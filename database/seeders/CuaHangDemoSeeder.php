<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

class CuaHangDemoSeeder extends Seeder
{
    private const STATES = ['cho_xac_nhan', 'da_xac_nhan', 'dang_giao', 'hoan_tat', 'giao_that_bai', 'da_hoan_hang', 'da_huy'];

    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new RuntimeException('Chỉ chạy dữ liệu demo ở local/testing.');
        }

        DB::transaction(function () {
            $this->call(DanhMucDayDuSeeder::class);
            $items = DB::table('quy_cach as q')->join('san_pham as s', 's.ma_san_pham', '=', 'q.ma_san_pham')
                ->select('q.*', 's.ten_san_pham')->get()->keyBy('sku');
            if (! DB::table('don_hang')->where('ma_tra_cuu', 'DTDEMO001')->exists()) {
                DB::table('san_pham')->where('ma_san_pham', $items['DT-YT800']->ma_san_pham)
                    ->where('slug', 'dtnest-yen-tuoi-tho-800g')->update(['hien_thi' => 0]);
            }
            $this->admins();
            $this->banners();
            $this->promotions($items);
            $customers = $this->customers();
            $this->orders($customers, $items);
            $this->reviews($customers, $items);
        });
    }

    private function admins(): void
    {
        foreach (['admin' => 'admin123', 'demo_nhanvien' => 'DemoLocal!2026'] as $name => $password) {
            if (! DB::table('quan_tri_vien')->where('ten_dang_nhap', $name)->exists()) {
                DB::table('quan_tri_vien')->insert(['ten_dang_nhap' => $name, 'mat_khau_bam' => Hash::make($password)]);
            }
        }
    }

    private function banners(): void
    {
        foreach ([
            ['Yến sào DTNest', 'yen-sao.webp', 'Yến sào'],
            ['Yến sào và rong nho', 'rong-nho-va-yen-sao-tinh-khiet.webp', null],
            ['Rong nho Okinawa', 'rong-nho.webp', 'Rong nho'],
        ] as $index => [$title, $filename, $name]) {
            $path = 'images/banner/'.$filename;
            if (! is_file(public_path($path))) {
                throw new RuntimeException("Thiếu banner: {$path}");
            }
            if (! DB::table('banner')->where('duong_dan_anh', $path)->exists()) {
                $category = $name ? DB::table('danh_muc')->where('ten_danh_muc', $name)->value('ma_danh_muc') : null;
                DB::table('banner')->insert(['tieu_de' => $title, 'duong_dan_anh' => $path, 'thu_tu' => $index,
                    'duong_dan_lien_ket' => $category ? '/?danh_muc='.$category : '/?scroll=san-pham']);
            }
        }
    }

    private function promotions(Collection $items): void
    {
        $today = today('Asia/Ho_Chi_Minh');
        foreach ([
            ['[Demo] Yến tứ vị', 'DT-YTV70', 10, -1, 14],
            ['[Demo] Thạch rong nho', 'TTRN', 15, 15, 30],
            ['[Demo] Yến đông trùng', 'DT-YDT70', 5, -60, -45],
        ] as [$name, $sku, $discount, $start, $end]) {
            if (DB::table('khuyen_mai')->where('ten_khuyen_mai', $name)->exists()) {
                continue;
            }
            $id = DB::table('khuyen_mai')->insertGetId([
                'ten_khuyen_mai' => $name, 'phan_tram_giam' => $discount,
                'ngay_bat_dau' => $today->copy()->addDays($start)->toDateString(),
                'ngay_ket_thuc' => $today->copy()->addDays($end)->toDateString(),
            ], 'ma_khuyen_mai');
            DB::table('quy_cach_khuyen_mai')->insert(['ma_khuyen_mai' => $id, 'ma_quy_cach' => $items[$sku]->ma_quy_cach]);
        }
    }

    private function customers(): array
    {
        $customers = [];
        for ($i = 1; $i <= 10; $i++) {
            $phone = sprintf('00000000%02d', $i);
            $name = sprintf('Khách mẫu %02d', $i);
            $email = "dt-demo-{$i}@example.invalid";
            $row = DB::table('khach_hang')->where('so_dien_thoai', $phone)->first();
            if ($row && $row->email !== $email) {
                throw new RuntimeException('Số điện thoại mẫu bị trùng với hồ sơ khác.');
            }
            $address = "Địa chỉ thử nghiệm số {$i}, Nha Trang";
            $id = $row->ma_khach_hang ?? DB::table('khach_hang')->insertGetId([
                'ho_ten' => $name, 'so_dien_thoai' => $phone, 'email' => $email, 'dia_chi' => $address,
            ], 'ma_khach_hang');
            $customers[] = ['ma_khach_hang' => $id, 'ten_nguoi_nhan' => $name, 'so_dien_thoai_nhan' => $phone, 'dia_chi_giao' => $address];
        }

        return $customers;
    }

    private function orders(array $customers, Collection $items): void
    {
        // Historical fixtures. Inventory is the current snapshot, not an event replay.
        $now = now('Asia/Ho_Chi_Minh');
        $baskets = [
            ['KN-YDP70L6' => 1, 'TTRN' => 2],
            ['DT-YDT70HQ' => 1, 'CYH2' => 1],
            ['DT-RH100' => 2, 'DT-YK70C' => 1],
        ];
        // The six-state SQL schema records the return at delivery failure.
        $ddl = DB::selectOne('SHOW CREATE TABLE don_hang')->{'Create Table'};
        $separateReturn = str_contains($ddl, "'da_hoan_hang'");
        foreach (self::STATES as $index => $status) {
            if (! $separateReturn && $status === 'da_hoan_hang') {
                continue;
            }
            foreach ($baskets as $j => $cart) {
                $number = $index * 3 + $j + 1;
                $code = sprintf('DTDEMO%03d', $number);
                if (DB::table('don_hang')->where('ma_tra_cuu', $code)->exists()) {
                    continue;
                }
                $customer = $customers[($number - 1) % count($customers)];
                if ($j === 2) {
                    $customer['ma_khach_hang'] = null;
                    $customer['ten_nguoi_nhan'] = 'Khách vãng lai mẫu '.$number;
                }
                $placed = $now->copy()->subDays($number)->subMinutes($number);
                $failed = in_array($status, ['giao_that_bai', 'da_hoan_hang'], true);
                $restored = (! $separateReturn && $failed) || $status === 'da_hoan_hang' || ($status === 'da_huy' && $j !== 0);
                $subtotal = 0;
                $lines = [];
                foreach ($cart as $sku => $qty) {
                    $item = $items[$sku];
                    $subtotal += $qty * $item->gia_ban;
                    $lines[] = ['ma_quy_cach' => $item->ma_quy_cach, 'ten_san_pham_luc_dat' => $item->ten_san_pham,
                        'ten_quy_cach_luc_dat' => $item->ten_quy_cach, 'so_luong' => $qty, 'don_gia_luc_dat' => $item->gia_ban];
                }
                $id = DB::table('don_hang')->insertGetId([
                    ...$customer, 'ma_tra_cuu' => $code, 'ghi_chu' => '[Demo] Đơn thử nghiệm COD',
                    'phi_giao_hang' => $subtotal >= 500000 ? 0 : 30000,
                    'trang_thai' => $status, 'ngay_dat' => $placed,
                    'thu_cod_luc' => $status === 'hoan_tat' ? $placed->copy()->addHours(8) : null,
                    'giao_that_bai_luc' => $failed ? $placed->copy()->addHours(6) : null,
                    'ly_do_giao_that_bai' => $failed ? 'Không liên hệ được người nhận' : null,
                    'hoan_kho_luc' => $restored ? $placed->copy()->addHours(12) : null,
                ], 'ma_don_hang');
                foreach ($lines as $line) {
                    DB::table('chi_tiet_don_hang')->insert(['ma_don_hang' => $id, ...$line]);
                }
            }
        }
    }

    private function reviews(array $customers, Collection $items): void
    {
        $comments = ['Hộp bị móp khi nhận.', 'Giao chậm hơn dự kiến.', 'Sản phẩm đúng mô tả.', 'Đóng gói cẩn thận.', 'Đúng quy cách, giao nhanh.'];
        foreach (['TTRN', 'KN-YDP70L6', 'DT-YDT70HQ', 'CYH2', 'DT-RH100', 'DT-YK70C', 'CYRN', 'DT-YKD70', 'DT-RT100', 'DT-YTV70'] as $i => $sku) {
            $key = ['ma_khach_hang' => $customers[$i]['ma_khach_hang'], 'ma_san_pham' => $items[$sku]->ma_san_pham];
            if (! DB::table('danh_gia_san_pham')->where($key)->exists()) {
                DB::table('danh_gia_san_pham')->insert([...$key, 'so_sao' => $i % 5 + 1, 'binh_luan' => '[Demo] '.$comments[$i % 5]]);
            }
        }
    }
}
