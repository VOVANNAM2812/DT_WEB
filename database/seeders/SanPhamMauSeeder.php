<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class SanPhamMauSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Dữ liệu mẫu chỉ được nạp ở môi trường local/testing.');
        }

        $data = json_decode(file_get_contents(database_path('data/san_pham_mau.json')), true, 512, JSON_THROW_ON_ERROR);

        foreach ($data['san_pham'] as $product) {
            foreach ($product['quy_cach'] as $variant) {
                foreach ($variant['hinh_anh'] as $path) {
                    if (! is_file(public_path($path))) {
                        throw new RuntimeException("Thiếu ảnh mẫu: {$path}");
                    }
                }
            }
        }

        $added = DB::transaction(function () use ($data): array {
            $categories = [];

            foreach ($data['danh_muc'] as $category) {
                $categories[$category['ten_danh_muc']] = DB::table('danh_muc')
                    ->where('ten_danh_muc', $category['ten_danh_muc'])->value('ma_danh_muc')
                    ?? DB::table('danh_muc')->insertGetId($category, 'ma_danh_muc');
            }

            $added = ['san_pham' => 0, 'quy_cach' => 0];

            foreach ($data['san_pham'] as $product) {
                $variants = $product['quy_cach'];
                $category = $product['danh_muc'];
                $id = DB::table('san_pham')->where('slug', $product['slug'])->value('ma_san_pham');
                $owners = DB::table('quy_cach')->whereIn('sku', array_column($variants, 'sku'))
                    ->pluck('ma_san_pham')->unique()->values();

                // If the existing product's slug was edited, resolve it by its SKUs.
                // Never move SKUs between products or overwrite administrator edits.
                if ($owners->count() > 1 || ($id !== null && $owners->contains(fn ($owner) => (int) $owner !== (int) $id))) {
                    throw new RuntimeException("Các SKU của {$product['slug']} đang thuộc sản phẩm khác nhau. Kiểm tra thủ công trước khi nạp mẫu.");
                }

                $id ??= $owners->first();

                if ($id === null) {
                    unset($product['quy_cach'], $product['danh_muc']);
                    $product['ma_danh_muc'] = $categories[$category];
                    $id = DB::table('san_pham')->insertGetId($product, 'ma_san_pham');
                    $added['san_pham']++;
                } else {
                    foreach (['thanh_phan', 'cach_dung'] as $field) {
                        DB::table('san_pham')->where('ma_san_pham', $id)
                            ->where(fn ($query) => $query->whereNull($field)->orWhere($field, ''))
                            ->update([$field => $product[$field]]);
                    }
                }

                foreach ($variants as $variant) {
                    if (DB::table('quy_cach')->where('sku', $variant['sku'])->exists()) {
                        continue;
                    }

                    $images = $variant['hinh_anh'];
                    unset($variant['hinh_anh']);
                    $variant['ma_san_pham'] = $id;
                    $variantId = DB::table('quy_cach')->insertGetId($variant, 'ma_quy_cach');

                    foreach ($images as $order => $path) {
                        DB::table('anh_quy_cach')->insert([
                            'ma_quy_cach' => $variantId,
                            'duong_dan_anh' => $path,
                            'thu_tu' => $order,
                        ]);
                    }

                    $added['quy_cach']++;
                }
            }

            return $added;
        });

        $this->command?->info("Đã thêm {$added['san_pham']} sản phẩm và {$added['quy_cach']} quy cách; SKU có sẵn được giữ nguyên.");
    }
}
