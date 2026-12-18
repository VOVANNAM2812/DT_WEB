<?php

namespace App\Services;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StoreCatalog
{
    public function category(Request $r): array
    {
        $id = $r->integer('ma_danh_muc') ?: null;
        $data = $r->validate(['ma_danh_muc' => 'nullable|integer|exists:danh_muc,ma_danh_muc',
            'ten_danh_muc' => ['required', 'string', 'max:150', Rule::unique('danh_muc', 'ten_danh_muc')->ignore($id, 'ma_danh_muc')],
            'mo_ta' => 'nullable|string|max:10000']);
        unset($data['ma_danh_muc']);
        $id ? DB::table('danh_muc')->where('ma_danh_muc', $id)->update($data) : DB::table('danh_muc')->insert($data);

        return [];
    }

    public function product(Request $r): array
    {
        $data = $r->validate([
            'product' => 'required|array', 'product.ma_san_pham' => 'nullable|integer|exists:san_pham,ma_san_pham',
            'product.ma_danh_muc' => 'required|integer|exists:danh_muc,ma_danh_muc',
            'product.ten_san_pham' => 'required|string|max:255', 'product.slug' => 'required|string|max:255|regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
            'product.thuong_hieu' => 'nullable|string|max:150', 'product.mo_ta' => 'nullable|string|max:20000',
            'product.thanh_phan' => 'nullable|string|max:20000', 'product.cach_dung' => 'nullable|string|max:20000',
            'product.khong_duong' => 'nullable|integer|in:0,1', 'product.hien_thi' => 'required|integer|in:0,1',
            'variants' => 'required|array|min:1|max:30', 'variants.*.ma_quy_cach' => 'nullable|integer|min:1',
            'variants.*.sku' => 'required|string|max:32|distinct:ignore_case|regex:/^\S+$/',
            'variants.*.ten_quy_cach' => 'required|string|max:150|distinct:ignore_case',
            'variants.*.thu_tu' => 'required|integer|min:0|max:1000', 'variants.*.gia_ban' => 'required|integer|min:1|max:1000000000',
            'variants.*.so_luong_ton' => 'required_without:variants.*.ma_quy_cach|integer|min:0|max:1000000', 'variants.*.hien_thi' => 'required|integer|in:0,1',
            'variants.*.imageUrls' => 'required|array|max:12', 'variants.*.imageUrls.*' => 'required|string|max:3000000',
            'promotionIds' => 'present|array', 'promotionIds.*' => 'integer|distinct|exists:khuyen_mai,ma_khuyen_mai',
            'extraCategoryIds' => 'present|array', 'extraCategoryIds.*' => 'integer|distinct|exists:danh_muc,ma_danh_muc',
        ]);

        return DB::transaction(function () use ($data) {
            $product = $data['product'];
            $id = $product['ma_san_pham'] ?? null;
            unset($product['ma_san_pham']);
            if ($id) {
                DB::table('san_pham')->where('ma_san_pham', $id)->lockForUpdate()->first();
                DB::table('san_pham')->where('ma_san_pham', $id)->update($product);
            } else {
                $id = DB::table('san_pham')->insertGetId($product, 'ma_san_pham');
            }
            // Capture before edits: removing a SKU must not erase discounts on surviving SKUs.
            $previous = self::commonPromotions()->where('qc.ma_san_pham', $id)->pluck('ma_khuyen_mai');
            $kept = [];
            foreach ($data['variants'] as $variant) {
                $variantId = $variant['ma_quy_cach'] ?? null;
                $images = $variant['imageUrls'];
                unset($variant['ma_quy_cach'], $variant['imageUrls']);
                $variant['ma_san_pham'] = $id;
                $variant['sku'] = strtoupper(trim($variant['sku']));
                if ($variantId) {
                    abort_unless(DB::table('quy_cach')->where('ma_quy_cach', $variantId)->where('ma_san_pham', $id)->exists(), 422, 'Quy cách không thuộc sản phẩm.');
                    // Existing stock is changed only by stock operations and order transitions.
                    unset($variant['so_luong_ton']);
                    DB::table('quy_cach')->where('ma_quy_cach', $variantId)->update($variant);
                } else {
                    $variantId = DB::table('quy_cach')->insertGetId($variant, 'ma_quy_cach');
                }
                $kept[] = $variantId;
                DB::table('anh_quy_cach')->where('ma_quy_cach', $variantId)->delete();
                foreach ($images as $position => $path) {
                    DB::table('anh_quy_cach')->insert(['ma_quy_cach' => $variantId,
                        'duong_dan_anh' => $this->image($path), 'thu_tu' => $position]);
                }
            }
            $removed = DB::table('quy_cach')->where('ma_san_pham', $id)->whereNotIn('ma_quy_cach', $kept)->pluck('ma_quy_cach');
            if (DB::table('chi_tiet_don_hang')->whereIn('ma_quy_cach', $removed)->exists()) {
                throw ValidationException::withMessages(['variants' => 'Quy cách đã có đơn hàng chỉ được ẩn, không được xóa.']);
            }
            DB::table('quy_cach')->whereIn('ma_quy_cach', $removed)->delete();
            $this->syncProductPromotions($id, $data['promotionIds'], $previous);
            DB::table('san_pham_danh_muc')->where('ma_san_pham', $id)->delete();
            foreach ($data['extraCategoryIds'] as $category) {
                DB::table('san_pham_danh_muc')->insert(['ma_san_pham' => $id, 'ma_danh_muc' => $category]);
            }

            return ['maSanPham' => $id];
        }, 3);
    }

    // Compatibility projection only. A product-wide discount must cover every SKU.
    public static function commonPromotions(): \Illuminate\Database\Query\Builder
    {
        return DB::table('quy_cach as qc')
            ->join('quy_cach_khuyen_mai as link', 'link.ma_quy_cach', '=', 'qc.ma_quy_cach')
            ->select('qc.ma_san_pham', 'link.ma_khuyen_mai')
            ->groupBy('qc.ma_san_pham', 'link.ma_khuyen_mai')
            ->havingRaw('COUNT(*) = (SELECT COUNT(*) FROM quy_cach q WHERE q.ma_san_pham = qc.ma_san_pham)');
    }

    public function syncProductPromotions(int $product, array $promotionIds, ?\Illuminate\Support\Collection $previous = null): void
    {
        $previous ??= self::commonPromotions()->where('qc.ma_san_pham', $product)->pluck('ma_khuyen_mai');
        $removed = $previous->diff($promotionIds);
        $variants = DB::table('quy_cach')->where('ma_san_pham', $product)->pluck('ma_quy_cach');
        if ($removed->isNotEmpty()) {
            DB::table('quy_cach_khuyen_mai')->whereIn('ma_quy_cach', $variants)
                ->whereIn('ma_khuyen_mai', $removed)->delete();
        }
        $rows = [];
        foreach ($variants as $variant) {
            foreach ($promotionIds as $id) {
                $rows[] = ['ma_quy_cach' => $variant, 'ma_khuyen_mai' => $id];
            }
        }
        if ($rows) {
            DB::table('quy_cach_khuyen_mai')->upsert($rows, ['ma_quy_cach', 'ma_khuyen_mai'], ['ma_khuyen_mai']);
        }
    }

    public function removeProduct(int $id): array
    {
        return DB::transaction(function () use ($id) {
            $variants = DB::table('quy_cach')->where('ma_san_pham', $id)->pluck('ma_quy_cach');
            if (DB::table('chi_tiet_don_hang')->whereIn('ma_quy_cach', $variants)->exists()
                || DB::table('danh_gia_san_pham')->where('ma_san_pham', $id)->exists()) {
                throw ValidationException::withMessages(['product' => 'Sản phẩm đã có đơn hoặc đánh giá. Hãy ẩn sản phẩm.']);
            }
            DB::table('quy_cach')->whereIn('ma_quy_cach', $variants)->delete();
            DB::table('san_pham')->where('ma_san_pham', $id)->delete();

            return [];
        });
    }

    public function banner(Request $r): array
    {
        $data = $r->validate(['ma_banner' => 'nullable|integer|exists:banner,ma_banner', 'tieu_de' => 'nullable|string|max:150',
            'duong_dan_anh' => 'required|string|max:3000000', 'duong_dan_lien_ket' => 'nullable|string|max:2000',
            'thu_tu' => 'required|integer|min:0|max:10000', 'hien_thi' => 'required|integer|in:0,1']);
        $id = $data['ma_banner'] ?? null;
        unset($data['ma_banner']);
        $data['duong_dan_anh'] = $this->image($data['duong_dan_anh']);
        $link = $data['duong_dan_lien_ket'] ?? '';
        if ($link && ! preg_match('~^(https?://|/(?!/))~i', $link)) {
            throw ValidationException::withMessages(['duong_dan_lien_ket' => 'Liên kết banner không hợp lệ.']);
        }
        $id ? DB::table('banner')->where('ma_banner', $id)->update($data) : DB::table('banner')->insert($data);

        return [];
    }

    public function promotion(Request $r): array
    {
        $data = $r->validate(['ma_khuyen_mai' => 'nullable|integer|exists:khuyen_mai,ma_khuyen_mai',
            'ten_khuyen_mai' => 'required|string|max:255', 'phan_tram_giam' => 'required|integer|min:1|max:99',
            'ngay_bat_dau' => 'required|date_format:Y-m-d', 'ngay_ket_thuc' => 'required|date_format:Y-m-d|after_or_equal:ngay_bat_dau']);
        $id = $data['ma_khuyen_mai'] ?? null;
        unset($data['ma_khuyen_mai']);
        $id ? DB::table('khuyen_mai')->where('ma_khuyen_mai', $id)->update($data) : DB::table('khuyen_mai')->insert($data);

        return [];
    }

    public function image(string $path): string
    {
        if (preg_match('~^data:image/(png|jpeg|webp);base64,(.+)$~s', $path, $match)) {
            $bytes = base64_decode($match[2], true);
            $info = $bytes ? @getimagesizefromstring($bytes) : false;
            if (! $info || strlen($bytes) > 2 * 1024 * 1024 || ! in_array($info['mime'], ['image/png', 'image/jpeg', 'image/webp'], true)) {
                throw ValidationException::withMessages(['image' => 'Ảnh phải là PNG/JPEG/WebP và không quá 2 MB.']);
            }
            $extension = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$info['mime']];
            $name = 'uploads/catalog/'.Str::uuid().'.'.$extension;
            File::ensureDirectoryExists(public_path('uploads/catalog'));
            File::put(public_path($name), $bytes);

            return $name;
        }
        if (filter_var($path, FILTER_VALIDATE_URL) && in_array(strtolower(parse_url($path, PHP_URL_SCHEME)), ['https', 'http'], true)) {
            return $path;
        }
        $path = ltrim($path, '/');
        if (! str_contains($path, '..') && preg_match('~^(images/|uploads/catalog/)~', $path)) {
            return $path;
        }

        throw ValidationException::withMessages(['image' => 'Đường dẫn ảnh không hợp lệ.']);
    }
}
