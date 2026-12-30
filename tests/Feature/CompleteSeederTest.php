<?php

namespace Tests\Feature;

use Database\Seeders\CuaHangDemoSeeder;
use Database\Seeders\DanhMucDayDuSeeder;
use Database\Seeders\SanPhamMauSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CompleteSeederTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (getenv('DT_WEB_RUN_MYSQL_TESTS') !== '1') {
            $this->markTestSkipped('Cần database MySQL kiểm thử riêng.');
        }
        if (config('database.default') !== 'mysql' || ! preg_match('/^dt_web_test_[a-z0-9_]+$/', DB::getDatabaseName())) {
            throw new \RuntimeException('Chỉ cho phép dt_web_test_*');
        }
        $this->artisan('migrate:fresh', ['--force' => true])->assertSuccessful();
    }

    public function test_catalogue_uses_only_priced_variants_with_matching_source_photos(): void
    {
        $this->seed(DanhMucDayDuSeeder::class);
        $this->assertDatabaseCount('san_pham', 14);
        $this->assertDatabaseCount('danh_muc', 2);
        $this->assertDatabaseCount('san_pham_danh_muc', 1);
        $this->assertDatabaseCount('don_hang', 0);
        $this->assertDatabaseCount('quan_tri_vien', 0);
        $this->assertDatabaseCount('quy_cach', 35);
        $this->assertDatabaseCount('anh_quy_cach', 149);
        $images = collect($this->getJson('/api/san-pham')->assertOk()->json('data'))
            ->pluck('quy_cachs')->flatten(1)->pluck('anhs')->flatten(1);
        $this->assertCount(149, $images);
        foreach ($images as $image) {
            $path = rawurldecode(parse_url($image['url'], PHP_URL_PATH));
            $this->assertSame('/'.$image['duong_dan_anh'], $path);
            $this->assertFileExists(public_path(ltrim($path, '/')));
        }
        $sources = collect(json_decode(file_get_contents(database_path('data/danh_muc_san_pham_drive.json')), true)['san_pham'])->keyBy('sku');
        foreach (DB::table('quy_cach')->get() as $variant) {
            $source = $sources[$variant->sku];
            $this->assertSame($source['price_pdf'], $variant->gia_ban);
            $photos = DB::table('anh_quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->pluck('duong_dan_anh');
            $this->assertNotEmpty($photos);
            $this->assertSame($photos->count(), $photos->unique()->count());
            $skuPrefix = 'images/products/'.strtolower($variant->sku).'/';
            foreach ($photos as $photo) {
                $this->assertStringStartsWith($skuPrefix, $photo);
                $this->assertStringEndsWith('.webp', $photo);
            }
        }
        $this->assertDatabaseMissing('quy_cach', ['sku' => 'DT-YK70HQ']);
        $this->assertDatabaseMissing('quy_cach', ['sku' => 'KS-RN100']);
    }

    public function test_demo_is_repeatable_and_preserves_legacy_ids_and_edits(): void
    {
        $this->seed(SanPhamMauSeeder::class);
        $ids = DB::table('quy_cach')->pluck('ma_san_pham', 'sku');
        DB::table('quy_cach')->where('sku', 'KN-YDP70')->update(['gia_ban' => 41000, 'so_luong_ton' => 7]);
        $this->seed(CuaHangDemoSeeder::class);
        $this->assertDatabaseCount('san_pham', 15);
        $this->assertDatabaseCount('san_pham', DB::table('san_pham')->where('hien_thi', 1)->count() + 1);
        $this->assertDatabaseHas('quy_cach', ['so_luong_ton' => 0]);
        $this->assertDatabaseHas('quy_cach', ['sku' => 'KN-YDP70', 'gia_ban' => 41000, 'so_luong_ton' => 7]);
        foreach ($ids as $sku => $owner) {
            $this->assertDatabaseHas('quy_cach', ['sku' => $sku, 'ma_san_pham' => $owner]);
        }
        $this->assertSame(array_fill(0, 7, 3), DB::table('don_hang')->groupBy('trang_thai')->selectRaw('count(*) as n')->pluck('n')->all());
        $this->assertDatabaseCount('chi_tiet_don_hang', 42);
        $this->assertDatabaseCount('khach_hang', 10);
        $this->assertDatabaseCount('danh_gia_san_pham', 10);
        $this->assertDatabaseCount('banner', 3);
        $this->assertDatabaseCount('khuyen_mai', 3);
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 3);
        $this->assertDatabaseCount('quan_tri_vien', 2);
        $this->assertDatabaseCount('xac_thuc_otp', 0);
        $this->assertTrue(Hash::check('DemoLocal!2026', DB::table('quan_tri_vien')->where('ten_dang_nhap', 'demo_nhanvien')->value('mat_khau_bam')));
        DB::table('don_hang')->where('ma_tra_cuu', 'DTDEMO001')->update(['trang_thai' => 'da_huy']);
        $snapshot = fn () => collect(DB::select('SHOW TABLES'))->map(fn ($t) => DB::table(array_values((array) $t)[0])->get()->toJson())->all();
        $before = $snapshot();
        $this->seed(CuaHangDemoSeeder::class);
        $this->assertSame($before,$snapshot());
    }
}
