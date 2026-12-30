<?php

namespace Tests\Feature;

use App\Services\StoreOrders;
use App\Services\ThongKeDonHangService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class VoucherTest extends StoreTestCase
{
    private const ADMIN = '/api/admin/voucher';

    private const CART = '/api/gio-hang/voucher';

    private const BASE = ['ten_voucher' => 'Giảm giá', 'loai_giam' => 'phan_tram', 'gia_tri_giam' => 10,
        'ngay_bat_dau' => '2020-01-01', 'ngay_ket_thuc' => '2099-12-31'];

    private function createVoucher(string $code, array $data = []): int
    {
        return DB::table('voucher')->insertGetId(['ma_ap_dung' => $code] + $data + self::BASE, 'ma_voucher');
    }

    public function test_admin_permissions_and_rules(): void
    {
        $input = ['ma_ap_dung' => 'sale10', 'da_su_dung' => 100] + self::BASE;
        $this->postJson(self::ADMIN, $input)->assertUnauthorized();
        $this->login();
        $this->postJson(self::ADMIN, ['gia_tri_giam' => 101] + $input)->assertUnprocessable();
        $this->postJson(self::ADMIN, ['ngay_ket_thuc' => '2019-01-01'] + $input)->assertUnprocessable();
        $id = $this->postJson(self::ADMIN, $input)->assertCreated()->assertJsonPath('ma_ap_dung', 'SALE10')->assertJsonPath('da_su_dung', 0)->json('ma_voucher');
        $this->postJson(self::ADMIN, $input)->assertUnprocessable();
        $this->patchJson(self::ADMIN."/$id", ['gia_tri_giam' => 20])->assertOk()->assertJsonPath('gia_tri_giam', 20);
        $this->patchJson(self::ADMIN."/$id/trang-thai", ['hien_thi' => 0])->assertOk();
        $this->getJson(self::ADMIN)->assertOk()->assertJsonPath('data.0.hien_thi', 0);
        $this->getJson(self::CART)->assertJsonCount(0, 'voucher');
    }

    public function test_selection_replacement_and_cod(): void
    {
        $a = $this->createVoucher('A', ['giam_toi_da' => 5000]);
        $b = $this->createVoucher('B', ['loai_giam' => 'so_tien', 'gia_tri_giam' => 10000]);
        $s = $this->createVoucher('SHIP', ['loai_giam' => 'van_chuyen', 'gia_tri_giam' => 50000]);
        $this->postJson('/api/gio-hang', $this->payload()['cart'][0])->assertOk();
        $this->getJson(self::CART)->assertJsonPath('de_xuat.tien_hang.ma_voucher', $b);
        $this->postJson(self::CART, ['ma_ap_dung' => 'A'])->assertJsonPath('tong_tien', 99000);
        $this->postJson(self::CART, ['ma_voucher' => $b])->assertJsonPath('voucher_ids', [$b]);
        $this->deleteJson(self::CART."/$b")->assertJsonPath('voucher_ids', []);
        $this->postJson(self::CART, ['ma_voucher' => $a])->assertOk();
        $this->postJson(self::CART, ['ma_voucher' => $s])->assertJsonPath('tong_tien', 69000);
        $ids = $this->postJson('/api/gio-hang/tinh-tien')->assertJsonPath('tong_tien', 69000)->json('voucher_ids');
        $id = $this->checkout(['voucher_ids' => $ids, 'tong_tien' => 1])->assertOk()->assertJsonPath('order.tong_tien', 69000)->json('order.ma_don_hang');
        $this->getJson(self::CART)->assertJsonPath('voucher_ids', []);
        DB::table('voucher')->update(['gia_tri_giam' => 1]);
        foreach (['da_xac_nhan', 'dang_giao', 'hoan_tat'] as $state) {
            app(StoreOrders::class)->transition($id, $state, null);
        }
        $report = app(ThongKeDonHangService::class)->tongHop([]);
        $this->assertSame(69000, $report['tong_cod']);
        $this->assertSame(0, $report['phi_giao_hang']);
    }

    public function test_invalid_vouchers_roll_back_order_and_quota(): void
    {
        $a = $this->createVoucher('A');
        $b = $this->createVoucher('B');
        $c = $this->createVoucher('C', ['don_toi_thieu' => 74001]);
        $d = $this->createVoucher('D', ['ngay_ket_thuc' => '2020-01-02']);
        $e = $this->createVoucher('E', ['hien_thi' => 0]);
        $s = $this->createVoucher('SHIP', ['loai_giam' => 'van_chuyen']);
        config(['store.freeShippingThreshold' => 74000]);
        foreach ([[$a, $b], [$a, $a], [$c], [$d], [$e], [$s], [9999]] as $ids) {
            $this->postJson('/api/don-hang', $this->payload(['voucher_ids' => $ids]))->assertUnprocessable();
        }
        $this->assertDatabaseCount('don_hang', 0);
        $this->assertDatabaseCount('don_hang_voucher', 0);
        $this->assertEquals(0, DB::table('voucher')->sum('da_su_dung'));
    }

    public function test_quota_replay_cancel_and_return(): void
    {
        $v = $this->createVoucher('ONLY', ['gioi_han_su_dung' => 1]);
        $this->getJson('/api/store')->assertOk();
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
        $headers = ['Idempotency-Key' => (string) Str::uuid()];
        $data = $this->payload(['voucher_ids' => [$v]]);
        $id = $this->postJson('/api/don-hang', $data, $headers)->assertJsonPath('order.tong_tien', 96600)->json('order.ma_don_hang');
        $this->postJson('/api/don-hang', $data, $headers)->assertOk()->assertJsonPath('order.ma_don_hang', $id);
        $this->postJson('/api/don-hang', $data)->assertUnprocessable();
        app(StoreOrders::class)->transition($id, 'da_huy', null);
        $this->assertDatabaseHas('voucher', ['da_su_dung' => 0]);
        $id = $this->postJson('/api/don-hang', $data)->assertOk()->json('order.ma_don_hang');
        foreach (['da_xac_nhan', 'dang_giao', 'giao_that_bai'] as $state) {
            app(StoreOrders::class)->transition($id, $state, 'Vắng nhà');
        }
        $this->assertDatabaseHas('voucher', ['da_su_dung' => 1]);
        app(StoreOrders::class)->transition($id, 'da_hoan_hang', null, true);
        $this->assertDatabaseHas('voucher', ['da_su_dung' => 0]);
        $this->assertDatabaseCount('don_hang_voucher', 2);
    }

    public function test_sku_discount_precedes_voucher_and_checkout_rechecks_availability(): void
    {
        $promo = DB::table('khuyen_mai')->insertGetId([
            'ten_khuyen_mai' => 'Giảm 20%', 'phan_tram_giam' => 20,
            'ngay_bat_dau' => '2020-01-01', 'ngay_ket_thuc' => '2099-12-31',
        ]);
        DB::table('quy_cach_khuyen_mai')->insert(['ma_khuyen_mai' => $promo, 'ma_quy_cach' => 1]);
        $base = DB::table('quy_cach')->where('ma_quy_cach', 1)->value('gia_ban');
        $subtotal = 2 * ($base - intdiv($base * 20, 100));
        $id = $this->createVoucher('EXTRA', ['don_toi_thieu' => $subtotal]);
        $this->postJson('/api/gio-hang', $this->payload()['cart'][0])->assertOk();
        $this->postJson(self::CART, ['ma_voucher' => $id])->assertOk()
            ->assertJsonPath('tam_tinh', $subtotal)->assertJsonPath('giam_tien_hang', intdiv($subtotal, 10));
        DB::table('voucher')->where('ma_voucher', $id)->update(['hien_thi' => 0]);
        $this->postJson('/api/gio-hang/tinh-tien')->assertJsonPath('hop_le', false)->assertJsonPath('tong_tien', null);
        $this->checkout(['voucher_ids' => [$id]])->assertUnprocessable();
        $this->assertDatabaseCount('don_hang', 0);
        $this->deleteJson('/api/gio-hang/1')->assertOk();
        $this->getJson(self::CART)->assertJsonPath('voucher_ids', []);
    }

    public function test_upgrade_preserves_existing_orders(): void
    {
        $this->checkout()->assertOk();
        $migration = require database_path('migrations/2026_12_24_000001_create_vouchers.php');
        $migration->down();
        $migration->up();
        $this->createVoucher('NEW');
        $migration->up();
        $this->assertDatabaseCount('voucher',1);
        $this->assertDatabaseCount('don_hang',1);
    }
}
