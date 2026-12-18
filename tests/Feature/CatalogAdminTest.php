<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class CatalogAdminTest extends TestCase
{
    use RefreshDatabase;

    protected function beforeRefreshingDatabase(): void
    {
        if (getenv('DT_WEB_RUN_MYSQL_TESTS') !== '1') {
            $this->markTestSkipped('Cần database MySQL kiểm thử riêng.');
        }

        if (config('database.default') !== 'mysql'
            || ! preg_match('/^dt_web_test_[a-z0-9_]+$/', config('database.connections.mysql.database'))) {
            throw new \RuntimeException('Chỉ chạy integration test trong database dt_web_test_ riêng.');
        }
    }

    public function test_admin_can_manage_catalog_images_and_promotions(): void
    {
        $this->postJson('/admin/san-pham')->assertUnauthorized();
        $this->loginAdmin();

        $main = $this->postJson('/admin/danh-muc', ['ten_danh_muc' => 'Hộp quà'])
            ->assertCreated()->json('ma_danh_muc');
        $extra = $this->postJson('/admin/danh-muc', ['ten_danh_muc' => 'Yến chưng'])
            ->assertCreated()->json('ma_danh_muc');
        $this->putJson("/admin/danh-muc/$extra", ['ten_danh_muc' => 'Yến chưng'])
            ->assertOk()->assertJsonPath('ma_danh_muc', $extra);

        $payload = [
            'slug' => 'yen-khong-duong', 'ten_san_pham' => 'Yến không đường', 'ma_danh_muc' => $main,
            'danh_muc_bo_sung' => [$extra],
        ];
        $this->postJson('/admin/san-pham', array_replace($payload, ['danh_muc_bo_sung' => [$main]]))
            ->assertUnprocessable()->assertJsonValidationErrors('danh_muc_bo_sung.0');
        $id = $this->postJson('/admin/san-pham', $payload)->assertCreated()->json('ma_san_pham');
        $variant = ['sku' => 'dt-ykd70hq', 'ten_quy_cach' => 'Hộp quà', 'gia_ban' => 100000, 'so_luong_ton' => 5];
        $variantId = $this->postJson("/admin/san-pham/$id/quy-cach", $variant)
            ->assertCreated()->assertJsonPath('sku', 'DT-YKD70HQ')->json('ma_quy_cach');
        $this->postJson("/admin/san-pham/$id/quy-cach", $variant)
            ->assertUnprocessable()->assertJsonValidationErrors('sku');
        $otherId = $this->postJson("/admin/san-pham/$id/quy-cach",
            array_replace($variant, ['sku' => 'DT-YKD70', 'ten_quy_cach' => 'Hũ lẻ', 'gia_ban' => 45000]))
            ->assertCreated()->json('ma_quy_cach');
        $this->getJson("/san-pham?ma_danh_muc=$extra&gia_den=50000")
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.ma_san_pham', $id)
            ->assertJsonCount(1, 'data.0.quy_cachs')->assertJsonPath('data.0.quy_cachs.0.sku', 'DT-YKD70');

        Storage::fake('public');
        $this->postJson("/admin/quy-cach/$variantId/anh", ['anh' => [UploadedFile::fake()->create('x.txt')]])
            ->assertUnprocessable()->assertJsonValidationErrors('anh.0');
        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+PK3cAAAAASUVORK5CYII=', true);
        $uploaded = $this->post("/admin/quy-cach/$variantId/anh", ['anh' => [
            UploadedFile::fake()->createWithContent('one.png', $png),
            UploadedFile::fake()->createWithContent('two.png', $png),
        ]], ['Accept' => 'application/json'])->assertCreated()->assertJsonCount(2)->json();
        $imageId = $uploaded[0]['ma_anh'];
        $this->assertSame(Storage::disk('public')->url($uploaded[0]['duong_dan_anh']), $uploaded[0]['url']);
        $this->deleteJson("/admin/quy-cach/$otherId/anh/$imageId")->assertNotFound();
        $this->deleteJson("/admin/quy-cach/$variantId/anh/$imageId")->assertNoContent();
        Storage::disk('public')->assertMissing($uploaded[0]['duong_dan_anh']);
        Storage::disk('public')->assertExists($uploaded[1]['duong_dan_anh']);

        $today = now('Asia/Ho_Chi_Minh');
        $promotion = [
            'ten_khuyen_mai' => 'Hôm nay', 'phan_tram_giam' => 15,
            'ngay_bat_dau' => $today->toDateString(),
            'ngay_ket_thuc' => $today->toDateString(), 'quy_cach' => [$variantId],
        ];
        $this->postJson('/admin/khuyen-mai', $promotion + ['san_pham' => [$id]])
            ->assertUnprocessable()->assertJsonValidationErrors('san_pham');
        $promotionId = $this->postJson('/admin/khuyen-mai', $promotion)->assertCreated()->json('ma_khuyen_mai');
        $this->postJson('/admin/khuyen-mai', array_replace($promotion, ['phan_tram_giam' => 20]))->assertCreated();
        $this->putJson("/admin/khuyen-mai/$promotionId", array_replace($promotion, ['phan_tram_giam' => 18]))->assertOk();
        $this->postJson('/admin/khuyen-mai', array_replace($promotion, [
            'phan_tram_giam' => 90,
            'ngay_bat_dau' => $today->copy()->addDay()->toDateString(),
            'ngay_ket_thuc' => $today->copy()->addDays(2)->toDateString(),
        ]))->assertCreated();
        $this->getJson('/admin/khuyen-mai')->assertOk()
            ->assertJsonPath('data.0.quy_cachs.0.ma_quy_cach', $variantId);
        $this->getJson("/san-pham/$id")->assertOk()->assertJsonPath('quy_cachs.0.gia_sau_giam', 80000)
            ->assertJsonPath('quy_cachs.0.phan_tram_giam', 20)
            ->assertJsonPath('quy_cachs.1.gia_sau_giam', 45000)
            ->assertJsonPath('quy_cachs.1.phan_tram_giam', 0)
            ->assertJsonCount(1, 'quy_cachs.0.anhs')->assertJsonCount(2, 'quy_cachs');
        $this->getJson("/san-pham?ma_danh_muc=$extra&gia_den=50000")
            ->assertOk()->assertJsonPath('data.0.quy_cachs.0.gia_sau_giam', 45000);

        unset($payload['danh_muc_bo_sung']);
        $this->putJson("/admin/san-pham/$id", array_replace($payload, ['ma_danh_muc' => $extra]))
            ->assertOk()->assertJsonCount(0, 'danh_muc_bo_sung');
        $this->patchJson("/admin/san-pham/$id/an")->assertOk()->assertJsonPath('hien_thi', false);
        $this->getJson("/san-pham/$id")->assertNotFound();
    }

    public function test_legacy_upload_and_remote_image_urls_are_preserved(): void
    {
        $file = new \App\Models\AnhQuyCach(['duong_dan_anh' => 'uploads/catalog/hu yen.jpg']);
        $this->assertSame(asset('uploads/catalog/hu%20yen.jpg'), $file->url);
        $remote = 'https://example.org/photos/hu.jpg?v=1';
        $file->duong_dan_anh = $remote;
        $this->assertSame($remote, $file->url);
    }

    public function test_upgrade_copies_legacy_promotions_to_existing_variants_once(): void
    {
        $category = DB::table('danh_muc')->insertGetId(['ten_danh_muc' => 'Yến']);
        $product = DB::table('san_pham')->insertGetId([
            'slug' => 'yen', 'ten_san_pham' => 'Yến', 'ma_danh_muc' => $category,
        ]);
        DB::table('quy_cach')->insert([
            ['ma_san_pham' => $product, 'sku' => 'YEN-HU', 'ten_quy_cach' => 'Hũ', 'gia_ban' => 50000],
            ['ma_san_pham' => $product, 'sku' => 'YEN-HOP', 'ten_quy_cach' => 'Hộp', 'gia_ban' => 100000],
        ]);
        $promotion = DB::table('khuyen_mai')->insertGetId([
            'ten_khuyen_mai' => 'Giảm giá cũ', 'phan_tram_giam' => 20,
            'ngay_bat_dau' => '2026-12-16', 'ngay_ket_thuc' => '2026-12-31',
        ]);
        DB::table('san_pham_khuyen_mai')->insert(['ma_san_pham' => $product, 'ma_khuyen_mai' => $promotion]);

        $migration = require database_path('migrations/2026_12_16_000001_apply_promotions_to_variants.php');
        $migration->up();
        $migration->up();

        $this->assertSame(
            ['YEN-HOP', 'YEN-HU'],
            DB::table('quy_cach_khuyen_mai')->join('quy_cach', 'quy_cach.ma_quy_cach', '=', 'quy_cach_khuyen_mai.ma_quy_cach')
                ->where('ma_khuyen_mai', $promotion)->orderBy('sku')->pluck('sku')->all()
        );
    }

    public function test_variant_images_enforce_the_total_upload_size_before_writing_files(): void
    {
        $this->loginAdmin();
        Storage::fake('public');
        $category = $this->postJson('/admin/danh-muc', ['ten_danh_muc' => 'Yến'])->assertCreated()->json('ma_danh_muc');
        $product = $this->postJson('/admin/san-pham', [
            'slug' => 'yen-chung', 'ten_san_pham' => 'Yến chưng', 'ma_danh_muc' => $category,
        ])->assertCreated()->json('ma_san_pham');
        $variant = $this->postJson("/admin/san-pham/$product/quy-cach", [
            'sku' => 'YEN-HU', 'ten_quy_cach' => 'Hũ', 'gia_ban' => 50000, 'so_luong_ton' => 5,
        ])->assertCreated()->json('ma_quy_cach');

        $png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+PK3cAAAAASUVORK5CYII=', true);
        $images = array_map(
            fn (int $index) => UploadedFile::fake()->createWithContent("$index.png", $png)->size(5 * 1024),
            range(1, 7)
        );
        $imageOverLimit = UploadedFile::fake()->createWithContent('extra.png', $png)->size(1);
        $headers = ['Accept' => 'application/json'];

        $this->post("/admin/quy-cach/$variant/anh", ['anh' => [...$images, $imageOverLimit]], $headers)
            ->assertUnprocessable()->assertJsonValidationErrors('anh');
        $this->assertDatabaseCount('anh_quy_cach', 0);
        $this->assertSame([], Storage::disk('public')->allFiles());

        $this->post("/admin/quy-cach/$variant/anh", ['anh' => $images], $headers)
            ->assertCreated()->assertJsonCount(7);
        $this->assertDatabaseCount('anh_quy_cach', 7);
    }

    private function loginAdmin(): void
    {
        DB::table('quan_tri_vien')->insert([
            'ten_dang_nhap' => 'quantri',
            'mat_khau_bam' => Hash::make('MatKhauThu!123'),
        ]);
        $this->postJson('/api/store/action', [
            'action' => 'admin_login',
            'payload' => ['username' => 'quantri', 'password' => 'MatKhauThu!123'],
        ])->assertOk();
    }
}
