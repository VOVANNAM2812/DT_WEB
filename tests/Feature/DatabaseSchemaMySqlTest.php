<?php

namespace Tests\Feature;

use Database\Seeders\SanPhamMauSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class DatabaseSchemaMySqlTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        if (getenv('DT_WEB_RUN_MYSQL_TESTS') !== '1') {
            $this->markTestSkipped('Bật DT_WEB_RUN_MYSQL_TESTS=1 với database thử riêng để chạy.');
        }

        $database = config('database.connections.mysql.database');

        if (config('database.default') !== 'mysql' || ! preg_match('/^dt_web_test_[a-z0-9_]+$/', $database)) {
            throw new \RuntimeException('Test chỉ được xóa/tạo bảng trong database MySQL riêng có tiền tố dt_web_test_.');
        }

        $this->artisan('migrate:fresh', ['--force' => true])->assertSuccessful();
        $this->seed(SanPhamMauSeeder::class);
    }

    public function test_migration_creates_catalogue_with_independent_variants_and_photos(): void
    {
        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
        $this->assertTrue(Schema::hasTable('quy_cach_khuyen_mai'));
        $this->assertCount(18, Schema::getTableListing(DB::getDatabaseName(), false));
        $this->assertDatabaseCount('danh_muc', 2);
        $this->assertDatabaseCount('san_pham', 9);
        $this->assertDatabaseCount('quy_cach', 12);
        $this->assertDatabaseCount('anh_quy_cach', 15);
        $this->assertDatabaseCount('danh_gia_san_pham', 0);
        $this->assertFalse(Schema::hasColumn('san_pham', 'sku'));
        $this->assertFalse(Schema::hasColumn('san_pham', 'gia_ban'));
        $this->assertFalse(Schema::hasTable('anh_san_pham'));

        $jar = DB::table('quy_cach')->where('sku', 'DT-YDP70')->first();
        $gift = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ')->first();
        $this->assertSame($jar->ma_san_pham, $gift->ma_san_pham);
        $this->assertNotSame($jar->gia_ban, $gift->gia_ban);
        $this->assertNotSame($jar->so_luong_ton, $gift->so_luong_ton);
        $this->assertSame(2, DB::table('anh_quy_cach')->where('ma_quy_cach', $jar->ma_quy_cach)->count());
        $this->assertSame('images/products/dt-ydp70hq/DSC08831.webp', DB::table('anh_quy_cach')
            ->where('ma_quy_cach', $gift->ma_quy_cach)->value('duong_dan_anh'));
    }

    public function test_reseeding_keeps_edited_prices_stock_slugs_and_photos(): void
    {
        $variant = DB::table('quy_cach')->where('sku', 'DT-YDP70')->first();
        DB::table('quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->update(['gia_ban' => 47000, 'so_luong_ton' => 7]);
        DB::table('san_pham')->where('ma_san_pham', $variant->ma_san_pham)->update(['slug' => 'duong-phen-da-chinh-sua']);
        DB::table('anh_quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->update(['thu_tu' => 5]);

        $this->seed(SanPhamMauSeeder::class);
        $this->seed(SanPhamMauSeeder::class);

        $this->assertDatabaseCount('san_pham', 9);
        $this->assertDatabaseCount('quy_cach', 12);
        $this->assertDatabaseCount('anh_quy_cach', 15);
        $this->assertDatabaseHas('quy_cach', ['sku' => 'DT-YDP70', 'gia_ban' => 47000, 'so_luong_ton' => 7]);
        $this->assertDatabaseHas('san_pham', ['ma_san_pham' => $variant->ma_san_pham, 'slug' => 'duong-phen-da-chinh-sua']);
        $this->assertSame(2, DB::table('anh_quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->where('thu_tu', 5)->count());
    }

    public function test_foreign_keys_unique_skus_and_variant_validation_are_enforced(): void
    {
        $variant = (array) DB::table('quy_cach')->where('sku', 'DT-YDP70')->first();
        unset($variant['ma_quy_cach']);

        $this->rejects(fn () => DB::table('quy_cach')->insert($variant));
        $this->rejects(fn () => DB::table('quy_cach')->insert(array_replace($variant, ['sku' => 'TEST-NO-PARENT', 'ma_san_pham' => 999999])));
        $this->rejects(fn () => DB::table('quy_cach')->insert(array_replace($variant, ['sku' => 'TEST-SAME-NAME'])));
        $this->rejects(fn () => DB::table('quy_cach')->insert(array_replace($variant, ['sku' => 'TEST-ZERO', 'ten_quy_cach' => 'Mẫu lỗi', 'gia_ban' => 0])));
        $this->rejects(fn () => DB::table('quy_cach')->insert(array_replace($variant, ['sku' => 'TEST-NEGATIVE', 'ten_quy_cach' => 'Mẫu lỗi', 'so_luong_ton' => -1])));
    }

    public function test_failed_delivery_does_not_require_return_but_received_return_does(): void
    {
        $time = '2026-12-15 09:00:00';

        foreach (['cho_xac_nhan', 'da_xac_nhan', 'dang_giao', 'hoan_tat', 'giao_that_bai', 'da_hoan_hang', 'da_huy'] as $state) {
            $extra = match ($state) {
                'hoan_tat' => ['thu_cod_luc' => $time],
                'giao_that_bai' => ['giao_that_bai_luc' => $time, 'ly_do_giao_that_bai' => 'Khách hẹn giao lại'],
                'da_hoan_hang' => ['giao_that_bai_luc' => $time, 'hoan_kho_luc' => $time],
                default => [],
            };
            DB::table('don_hang')->insert($this->order($state, $extra));
        }

        $this->assertDatabaseHas('don_hang', ['trang_thai' => 'giao_that_bai', 'hoan_kho_luc' => null]);
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('dang_xu_ly')));
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('hoan_tat')));
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('giao_that_bai', ['giao_that_bai_luc' => $time])));
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('giao_that_bai', ['giao_that_bai_luc' => $time, 'ly_do_giao_that_bai' => 'Lỗi giao', 'hoan_kho_luc' => $time])));
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('da_hoan_hang', ['giao_that_bai_luc' => $time])));
        $this->rejects(fn () => DB::table('don_hang')->insert($this->order('dang_giao', ['hoan_kho_luc' => $time])));
    }

    public function test_order_lines_reference_selected_variant_and_keep_purchase_snapshot(): void
    {
        $id = DB::table('don_hang')->insertGetId($this->order('cho_xac_nhan'), 'ma_don_hang');
        $variant = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ')->first();
        $line = ['ma_don_hang' => $id, 'ma_quy_cach' => $variant->ma_quy_cach,
            'ten_san_pham_luc_dat' => 'DTNest - Yến chưng đường phèn 70ml',
            'ten_quy_cach_luc_dat' => 'Hộp quà 6 hũ', 'so_luong' => 2, 'don_gia_luc_dat' => 290000];
        DB::table('chi_tiet_don_hang')->insert($line);
        DB::table('quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->update(['gia_ban' => 300000, 'ten_quy_cach' => 'Hộp quà mới']);
        $this->assertDatabaseHas('chi_tiet_don_hang', $line);
        $this->rejects(fn () => DB::table('chi_tiet_don_hang')->insert($line));
        $this->rejects(fn () => DB::table('chi_tiet_don_hang')->insert(array_replace($line, ['ma_quy_cach' => 999999])));
    }

    public function test_upgrade_copies_legacy_promotions_to_existing_variants_once(): void
    {
        $this->createLegacyTable();
        $product = DB::table('quy_cach')->where('sku', 'DT-YDP70')->value('ma_san_pham');
        $promotion = $this->legacyPromotion($product);
        Schema::drop('quy_cach_khuyen_mai');

        $this->applyVariantPromotions();
        $this->retireProductPromotions();
        $this->retireProductPromotions();

        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
        $this->assertSame(['DT-YDP70', 'DT-YDP70HQ'], $this->linkedSkus($promotion));
    }

    public function test_tc01_first_upgrade_assigns_all_three_skus(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $promotion = $this->legacyPromotion($product);
        Schema::drop('quy_cach_khuyen_mai');

        $this->applyVariantPromotions();
        $this->retireProductPromotions();

        $this->assertSame(array_keys($variants), $this->linkedSkus($promotion));
        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
    }

    public function test_tc02_existing_selection_keeps_only_one_of_three_skus(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $promotion = $this->legacyPromotion($product);
        $this->linkSku($promotion, $variants['YEN-HU']);

        $this->applyVariantPromotions();
        $this->assertSame(['YEN-HU'], $this->linkedSkus($promotion));
        $this->retireProductPromotions();

        $this->assertSame(['YEN-HU'], $this->linkedSkus($promotion));
        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
    }

    public function test_tc03_removed_promotion_needs_review_and_is_never_reactivated(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $promotion = $this->legacyPromotion($product);
        $this->linkSku($promotion, $variants['YEN-HU']);
        DB::table('quy_cach_khuyen_mai')->where('ma_khuyen_mai', $promotion)->delete();

        $this->applyVariantPromotions();
        $this->assertReviewRequired($product, $promotion, 'YEN-HU');
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 0);

        // A selection on another product cannot resolve this product's missing links.
        $other = DB::table('quy_cach')->where('sku', 'DT-YDP70')->value('ma_quy_cach');
        $this->linkSku($promotion, $other);
        $this->assertReviewRequired($product, $promotion, 'YEN-HU');
        $this->assertSame(['DT-YDP70'], $this->linkedSkus($promotion));

        // After review, retire only the stale product-level assignment.
        DB::table('san_pham_khuyen_mai')->where('ma_san_pham', $product)
            ->where('ma_khuyen_mai', $promotion)->delete();
        $this->retireProductPromotions();
        $this->assertSame(['DT-YDP70'], $this->linkedSkus($promotion));
        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
    }

    public function test_tc04_repeating_both_migrations_does_not_duplicate_or_expand_links(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $promotion = $this->legacyPromotion($product);
        $this->linkSku($promotion, $variants['YEN-HOP']);
        $this->linkSku($promotion, $variants['YEN-LOC']);

        for ($i = 0; $i < 2; $i++) {
            $this->applyVariantPromotions();
            $this->retireProductPromotions();
            $this->assertSame(['YEN-HOP', 'YEN-LOC'], $this->linkedSkus($promotion));
        }
    }

    public function test_tc05_missing_variants_stop_the_upgrade_before_any_data_is_lost(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $valid = $this->legacyPromotion($product);
        $emptyProduct = DB::table('san_pham')->insertGetId([
            'slug' => 'chua-co-sku', 'ten_san_pham' => 'Chưa có SKU',
            'ma_danh_muc' => DB::table('danh_muc')->value('ma_danh_muc'),
        ]);
        $promotion = $this->legacyPromotion($emptyProduct);
        $this->linkSku($valid, $variants['YEN-HU']);
        $this->assertReviewRequired($emptyProduct, $promotion, 'Cần tạo quy cách');
        $this->assertSame(['YEN-HU'], $this->linkedSkus($valid));

        // Reproduce the same legacy data before the SKU pivot was first created.
        Schema::drop('quy_cach_khuyen_mai');

        try {
            $this->applyVariantPromotions();
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString("ma_san_pham={$emptyProduct}", $exception->getMessage());
            $this->assertStringContainsString("ma_khuyen_mai={$promotion}", $exception->getMessage());
            $this->assertFalse(Schema::hasTable('quy_cach_khuyen_mai'));
            $this->assertDatabaseCount('san_pham_khuyen_mai', 2);

            return;
        }

        $this->fail('Không được bắt đầu chuyển khi có sản phẩm thiếu quy cách.');
    }

    public function test_tc06_two_promotions_on_one_product_are_resolved_independently(): void
    {
        [$product, $variants] = $this->promotionFixture();
        $first = $this->legacyPromotion($product);
        $second = $this->legacyPromotion($product);
        $this->linkSku($first, $variants['YEN-HU']);

        $this->assertReviewRequired($product, $second, 'YEN-LOC');
        $this->assertDatabaseCount('san_pham_khuyen_mai', 2);
        $this->assertSame(['YEN-HU'], $this->linkedSkus($first));
        $this->assertSame([], $this->linkedSkus($second));

        $this->linkSku($second, $variants['YEN-LOC']);
        $this->retireProductPromotions();
        $this->assertSame(['YEN-HU'], $this->linkedSkus($first));
        $this->assertSame(['YEN-LOC'], $this->linkedSkus($second));
        $this->assertFalse(Schema::hasTable('san_pham_khuyen_mai'));
    }

    private function createLegacyTable(): void
    {
        DB::statement('CREATE TABLE san_pham_khuyen_mai (ma_san_pham BIGINT UNSIGNED, ma_khuyen_mai BIGINT UNSIGNED, PRIMARY KEY (ma_san_pham, ma_khuyen_mai))');
    }

    private function promotionFixture(): array
    {
        $this->createLegacyTable();
        $product = DB::table('san_pham')->insertGetId([
            'slug' => 'yen', 'ten_san_pham' => 'Yến', 'ma_danh_muc' => DB::table('danh_muc')->value('ma_danh_muc'),
        ]);
        $variants = [];
        foreach (['YEN-HOP', 'YEN-HU', 'YEN-LOC'] as $sku) {
            $variants[$sku] = DB::table('quy_cach')->insertGetId([
                'ma_san_pham' => $product, 'sku' => $sku, 'ten_quy_cach' => $sku, 'gia_ban' => 50000,
            ]);
        }

        return [$product, $variants];
    }

    private function legacyPromotion(int $product): int
    {
        $id = DB::table('khuyen_mai')->insertGetId([
            'ten_khuyen_mai' => 'Giảm giá cũ', 'phan_tram_giam' => 20,
            'ngay_bat_dau' => '2026-12-16', 'ngay_ket_thuc' => '2026-12-31',
        ]);
        DB::table('san_pham_khuyen_mai')->insert(['ma_san_pham' => $product, 'ma_khuyen_mai' => $id]);

        return $id;
    }

    private function linkSku(int $promotion, int $variant): void
    {
        DB::table('quy_cach_khuyen_mai')->insert(['ma_quy_cach' => $variant, 'ma_khuyen_mai' => $promotion]);
    }

    private function linkedSkus(int $promotion): array
    {
        return DB::table('quy_cach_khuyen_mai as link')
            ->join('quy_cach as qc', 'qc.ma_quy_cach', '=', 'link.ma_quy_cach')
            ->where('link.ma_khuyen_mai', $promotion)->orderBy('qc.sku')->pluck('qc.sku')->all();
    }

    private function assertReviewRequired(int $product, int $promotion, string $detail): void
    {
        try {
            $this->retireProductPromotions();
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString("ma_san_pham={$product}", $exception->getMessage());
            $this->assertStringContainsString("ma_khuyen_mai={$promotion}", $exception->getMessage());
            $this->assertStringContainsString($detail, $exception->getMessage());
            $this->assertDatabaseHas('san_pham_khuyen_mai', ['ma_san_pham' => $product, 'ma_khuyen_mai' => $promotion]);

            return;
        }

        $this->fail('Phải dừng để đối chiếu trước khi bỏ bảng cũ.');
    }

    private function applyVariantPromotions(): void
    {
        (require database_path('migrations/2026_12_16_000001_apply_promotions_to_variants.php'))->up();
    }

    private function retireProductPromotions(): void
    {
        (require database_path('migrations/2026_12_18_000001_retire_product_promotions.php'))->up();
    }

    public function test_rollback_and_existing_schema_guard_preserve_old_data(): void
    {
        $this->artisan('migrate:rollback', ['--force' => true])->assertSuccessful();
        $this->assertSame(['migrations'], Schema::getTableListing(DB::getDatabaseName(), false));
        Schema::create('anh_san_pham', fn ($table) => $table->string('marker'));
        DB::table('anh_san_pham')->insert(['marker' => 'giu-nguyen']);
        $migration = require database_path('migrations/2026_12_15_000001_create_dt_web_tables.php');

        try {
            $migration->up();
            $this->fail('Migration phải từ chối schema cũ trước khi tạo bảng.');
        } catch (\RuntimeException $exception) {
            $this->assertStringContainsString('anh_san_pham', $exception->getMessage());
        }

        $this->assertDatabaseHas('anh_san_pham', ['marker' => 'giu-nguyen']);
        $this->assertFalse(Schema::hasTable('san_pham'));
    }

    private function order(string $state, array $extra = []): array
    {
        return array_replace(['ma_tra_cuu' => bin2hex(random_bytes(16)), 'ten_nguoi_nhan' => 'Khách thử nghiệm',
            'so_dien_thoai_nhan' => '0900000000', 'dia_chi_giao' => 'Địa chỉ dữ liệu thử nghiệm',
            'trang_thai' => $state], $extra);
    }

    private function rejects(callable $operation): void
    {
        try {
            $operation();
        } catch (QueryException) {
            $this->addToAssertionCount(1);

            return;
        }

        $this->fail('Database phải từ chối bản ghi không hợp lệ.');
    }
}
