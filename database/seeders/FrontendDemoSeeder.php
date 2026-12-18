<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class FrontendDemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment(['local', 'testing'])) {
            throw new \RuntimeException('Tài khoản trình diễn chỉ dành cho local/testing.');
        }
        $this->call(SanPhamMauSeeder::class);
        if (! DB::table('quan_tri_vien')->where('ten_dang_nhap', 'admin')->exists()) {
            DB::table('quan_tri_vien')->insert(['ten_dang_nhap' => 'admin', 'mat_khau_bam' => Hash::make('admin123')]);
        }
        foreach ([
            ['Yến sào DTNest', 'images/banner/yen-sao.webp', '/?danh_muc=1'],
            ['Yến sào và rong nho', 'images/banner/rong-nho-va-yen-sao-tinh-khiet.webp', '/?scroll=san-pham'],
            ['Rong nho Okinawa', 'images/banner/rong-nho.webp', '/?danh_muc=2'],
        ] as $position => [$title, $image, $link]) {
            if (! DB::table('banner')->where('duong_dan_anh', $image)->exists()) {
                DB::table('banner')->insert(['tieu_de' => $title, 'duong_dan_anh' => $image,
                    'duong_dan_lien_ket' => $link, 'thu_tu' => $position]);
            }
        }
    }
}
