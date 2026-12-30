<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class DanhMucDayDuSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Danh mục mẫu chỉ dùng ở local/testing.');
        }

        $groups = json_decode(file_get_contents(database_path('data/san_pham_day_du.json')), true, 512, JSON_THROW_ON_ERROR);
        DB::transaction(function () use ($groups) {
            $categories = [];
            foreach (['Yến sào', 'Rong nho'] as $name) {
                $categories[$name] = DB::table('danh_muc')->where('ten_danh_muc', $name)->value('ma_danh_muc')
                    ?? DB::table('danh_muc')->insertGetId(['ten_danh_muc' => $name], 'ma_danh_muc');
            }

            foreach ($groups as $group) {
                $variants = $group['quy_cach'];
                $secondary = $group['danh_muc_phu'];
                $group['ma_danh_muc'] = $categories[$group['danh_muc']];
                unset($group['danh_muc'], $group['danh_muc_phu'], $group['quy_cach']);
                $owners = DB::table('quy_cach')->whereIn('sku', array_column($variants, 'sku'))
                    ->lockForUpdate()->pluck('ma_san_pham', 'sku');

                // The original seed has separate products for the zip bag and boxes.
                // Preserve their IDs, URLs and links when upgrading an existing catalogue.
                if ($group['slug'] === 'okinawa-rong-nho-tach-nuoc' && $owners->unique()->count() > 1) {
                    if (! isset($owners['DT-RT100'], $owners['DT-RH240'])
                        || ($owners['DT-RH100'] ?? $owners['DT-RH240']) !== $owners['DT-RH240']) {
                        throw new RuntimeException('Kiểm tra lại nhóm SKU Okinawa.');
                    }
                    $box = DB::table('san_pham')->where('ma_san_pham', $owners['DT-RH240']);
                    (clone $box)->where('ten_san_pham', 'Okinawa - Rong nho tách nước 240g (Hộp 12 gói)')
                        ->update(['ten_san_pham' => 'Okinawa - Rong nho tách nước (hộp)']);
                    foreach (['thanh_phan', 'cach_dung'] as $field) {
                        (clone $box)->whereNull($field)->update([$field => $group[$field]]);
                    }
                    foreach ($variants as $variant) {
                        $this->variant($owners[$variant['sku']] ?? $owners['DT-RH240'], $variant);
                    }

                    continue;
                }

                $product = DB::table('san_pham')->where('slug', $group['slug'])->value('ma_san_pham');
                if ($owners->unique()->count() > 1 || ($product !== null && $owners->isNotEmpty() && $owners->first() !== $product)) {
                    throw new RuntimeException('SKU và slug không khớp: '.$group['slug']);
                }
                $product ??= $owners->first();
                if ($product === null) {
                    $product = DB::table('san_pham')->insertGetId($group, 'ma_san_pham');
                } else {
                    foreach (['thanh_phan', 'cach_dung'] as $field) {
                        if ($group[$field] !== null) {
                            DB::table('san_pham')->where('ma_san_pham', $product)->whereNull($field)->update([$field => $group[$field]]);
                        }
                    }
                }
                foreach ($secondary as $name) {
                    $link = ['ma_san_pham' => $product, 'ma_danh_muc' => $categories[$name]];
                    if (! DB::table('san_pham_danh_muc')->where($link)->exists()) {
                        DB::table('san_pham_danh_muc')->insert($link);
                    }
                }
                foreach ($variants as $variant) {
                    $this->variant($product, $variant);
                }
            }
        });
    }

    private function variant(int $product, array $data): void
    {
        $images = $data['hinh_anh'];
        unset($data['hinh_anh']);
        $skuDir = strtolower(trim($data['sku']));
        $id = DB::table('quy_cach')->where('sku', $data['sku'])->value('ma_quy_cach')
            ?? DB::table('quy_cach')->insertGetId(['ma_san_pham' => $product, ...$data], 'ma_quy_cach');

        // Nâng cấp đường dẫn ảnh cũ (drive-catalog hoặc <mã>/0N.jpg|webp) sang <mã>/<tên-ảnh-gốc>.webp
        // mà không xóa ảnh quản trị viên tự tải lên và giữ nguyên tính chạy lặp lại.
        $legacyIds = DB::table('anh_quy_cach')->where('ma_quy_cach', $id)->get()
            ->filter(function (object $row) use ($skuDir): bool {
                $path = ltrim((string) $row->duong_dan_anh, '/');

                return str_starts_with($path, 'images/products/drive-catalog/')
                    || preg_match('#^images/products/'.preg_quote($skuDir, '#').'/(?:\d{2}\.(?:jpg|webp)|Bản sao của .+\.webp)$#iu', $path) === 1;
            })
            ->pluck('ma_anh')
            ->all();
        if ($legacyIds !== []) {
            DB::table('anh_quy_cach')->whereIn('ma_anh', $legacyIds)->delete();
        }

        $existing = DB::table('anh_quy_cach')->where('ma_quy_cach', $id)->pluck('thu_tu', 'duong_dan_anh');
        $position = $existing->isEmpty() ? 0 : $existing->max() + 1;
        foreach ($images as $path) {
            if (! is_file(public_path($path)) || ! @getimagesize(public_path($path))) {
                throw new RuntimeException("Ảnh không hợp lệ: {$path}");
            }
            if (! $existing->has($path)) {
                DB::table('anh_quy_cach')->insert(['ma_quy_cach' => $id, 'duong_dan_anh' => $path, 'thu_tu' => $position++]);
            }
        }
    }
}
