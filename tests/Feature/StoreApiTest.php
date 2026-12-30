<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;

class StoreApiTest extends StoreTestCase
{
    public function test_public_catalogue_hides_private_accounts_otp_and_other_orders(): void
    {
        $this->getJson('/api/store')->assertOk()->assertJsonCount(9, 'db.san_pham')
            ->assertJsonCount(12, 'db.quy_cach')->assertJsonCount(15, 'db.anh_quy_cach')
            ->assertJsonCount(3, 'db.banner')->assertJsonCount(0, 'db.quan_tri_vien')
            ->assertJsonCount(0, 'db.xac_thuc_otp')->assertJsonCount(0, 'db.khach_hang');
        $this->action('product_toggle', ['id' => 1])->assertUnauthorized();
        $this->action('admin_login', ['username' => 'admin', 'password' => 'wrong-password'])->assertUnprocessable();
        $this->login();
        $this->getJson('/api/store')->assertJsonPath('db.quan_tri_vien.0.mat_khau_bam', '');
    }

    public function test_customer_orders_do_not_follow_a_shared_browser(): void
    {
        $a = DB::table('khach_hang')->insertGetId(['so_dien_thoai' => '0901111111']);
        $b = DB::table('khach_hang')->insertGetId(['so_dien_thoai' => '0902222222']);
        $this->withSession(['store.customer_id' => $a]);
        $order = $this->checkout()->assertOk()->assertJsonCount(1, 'db.chi_tiet_don_hang')->json('order');
        $this->assertSame($a, $order['ma_khach_hang']);
        $this->action('logout_customer')->assertOk()
            ->assertJsonCount(0, 'db.don_hang')->assertJsonCount(0, 'db.chi_tiet_don_hang');
        $this->withSession(['store.customer_id' => $b, 'store.guest_order_ids' => [$order['ma_don_hang']]]);
        $this->getJson('/api/store')->assertOk()->assertJsonCount(0, 'db.don_hang')
            ->assertJsonCount(0, 'db.chi_tiet_don_hang');
        $this->action('lookup', ['code' => $order['ma_tra_cuu'], 'phone' => '0900000000'])
            ->assertOk()->assertJsonPath('order.ma_don_hang', $order['ma_don_hang']);
        $this->getJson('/api/store')->assertOk()->assertJsonCount(0, 'db.don_hang');
        $this->withSession(['store.customer_id' => $a])->getJson('/api/store')
            ->assertOk()->assertJsonCount(1, 'db.don_hang')->assertJsonCount(1, 'db.chi_tiet_don_hang');
    }

    public function test_checkout_recalculates_prices_does_not_deduct_stock_and_requires_code_plus_phone(): void
    {
        $stock = DB::table('quy_cach')->where('ma_quy_cach', 1)->value('so_luong_ton');
        $response = $this->checkout(['ma_khach_hang' => 999999, 'gia_ban' => 1, 'phi_giao_hang' => 0])->assertOk();
        $id = $response->json('order.ma_don_hang');
        $code = $response->json('order.ma_tra_cuu');
        $this->assertDatabaseHas('don_hang', ['ma_don_hang' => $id, 'ma_khach_hang' => null, 'phi_giao_hang' => 30000]);
        $this->assertDatabaseHas('chi_tiet_don_hang', ['ma_don_hang' => $id, 'don_gia_luc_dat' => 37000, 'so_luong' => 2]);
        $this->assertSame($stock, DB::table('quy_cach')->where('ma_quy_cach', 1)->value('so_luong_ton'));
        $this->flushSession();
        $this->getJson('/api/store')->assertJsonCount(0, 'db.don_hang');
        $this->action('lookup', ['code' => $code, 'phone' => '0900000001'])->assertNotFound();
        $this->action('lookup', ['code' => $code, 'phone' => '0900000000'])->assertOk()->assertJsonPath('order.ma_don_hang', $id);
        $this->getJson('/api/store')->assertJsonCount(1, 'db.don_hang');
    }

    public function test_server_applies_only_highest_active_discount_and_free_shipping_threshold(): void
    {
        foreach ([5, 10] as $discount) {
            $id = DB::table('khuyen_mai')->insertGetId(['ten_khuyen_mai' => 'Thử '.$discount, 'phan_tram_giam' => $discount,
                'ngay_bat_dau' => now()->subDay()->format('Y-m-d'), 'ngay_ket_thuc' => now()->addDay()->format('Y-m-d')], 'ma_khuyen_mai');
            DB::table('quy_cach_khuyen_mai')->insert(['ma_quy_cach' => 1, 'ma_khuyen_mai' => $id]);
        }
        $order = $this->checkout(['cart' => [['ma_quy_cach' => 1, 'so_luong' => 20]]])->assertOk();
        $this->assertDatabaseHas('chi_tiet_don_hang', ['ma_don_hang' => $order->json('order.ma_don_hang'), 'don_gia_luc_dat' => 33300]);
        $this->assertDatabaseHas('don_hang', ['ma_don_hang' => $order->json('order.ma_don_hang'), 'phi_giao_hang' => 0]);
    }

    public function test_legacy_product_promotion_can_be_narrowed_to_one_variant(): void
    {
        $this->login();
        $items = DB::table('quy_cach')->whereIn('sku', ['DT-YDP70', 'DT-YDP70HQ'])->get()->keyBy('sku');
        $box = $items['DT-YDP70HQ'];
        $promotion = [
            'ten_khuyen_mai' => 'Chương trình cũ', 'phan_tram_giam' => 20,
            'ngay_bat_dau' => today()->subDay()->toDateString(), 'ngay_ket_thuc' => today()->addDay()->toDateString(),
        ];
        $id = $this->postJson('/api/admin/khuyen-mai', $promotion)->assertCreated()->json('ma_khuyen_mai');
        $selection = ['ma_san_pham' => $box->ma_san_pham, 'ma_khuyen_mai' => $id];
        $this->action('promotion_toggle', $selection)->assertOk();
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 2);
        $this->getJson('/api/store')->assertOk()->assertJsonPath('db.san_pham_khuyen_mai.0.ma_khuyen_mai', $id);
        $this->action('promotion_toggle', $selection)->assertOk();
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 0);
        $this->action('promotion_toggle', $selection)->assertOk();
        $this->putJson('/api/admin/khuyen-mai/'.$id, $promotion + ['quy_cach' => [$box->ma_quy_cach]])->assertOk();
        $this->getJson('/api/store')->assertOk()->assertJsonCount(0, 'db.san_pham_khuyen_mai');
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 1);
        $this->assertDatabaseHas('quy_cach_khuyen_mai', ['ma_khuyen_mai' => $id, 'ma_quy_cach' => $box->ma_quy_cach]);
    }

    public function test_variant_promotion_matches_store_and_checkout_without_discounting_the_jar(): void
    {
        $this->login();
        $box = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ')->first();
        $jar = DB::table('quy_cach')->where('sku', 'DT-YDP70')->first();
        $today = today('Asia/Ho_Chi_Minh');
        $id = DB::table('khuyen_mai')->insertGetId([
            'ten_khuyen_mai' => 'Box', 'phan_tram_giam' => 20,
            'ngay_bat_dau' => $today->toDateString(), 'ngay_ket_thuc' => $today->toDateString(),
        ], 'ma_khuyen_mai');
        $selection = ['ma_san_pham' => $box->ma_san_pham, 'ma_khuyen_mai' => $id];
        $this->action('promotion_toggle', $selection)->assertOk();
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 2);
        $this->action('promotion_toggle', $selection)->assertOk();
        $this->assertDatabaseCount('quy_cach_khuyen_mai', 0);
        DB::table('quy_cach_khuyen_mai')->insert(['ma_quy_cach' => $box->ma_quy_cach, 'ma_khuyen_mai' => $id]);
        $this->action('logout_admin')->assertOk();
        $snapshot = $this->getJson('/api/store')->assertOk()->assertJsonCount(0, 'db.san_pham_khuyen_mai')
            ->assertJsonCount(1, 'db.quy_cach_khuyen_mai');
        $store = collect($snapshot->json('db.quy_cach'))->keyBy('sku');
        $this->assertSame(20, $store['DT-YDP70HQ']['phan_tram_giam']);
        $this->assertSame(0, $store['DT-YDP70']['phan_tram_giam']);
        $order = $this->checkout(['cart' => [
            ['ma_quy_cach' => $box->ma_quy_cach, 'so_luong' => 1],
            ['ma_quy_cach' => $jar->ma_quy_cach, 'so_luong' => 1],
        ]])->assertOk()->json('order');
        foreach (['DT-YDP70HQ' => 232000, 'DT-YDP70' => 45000] as $sku => $price) {
            $this->assertSame($price, $store[$sku]['gia_sau_giam']);
            $this->assertDatabaseHas('chi_tiet_don_hang', [
                'ma_don_hang' => $order['ma_don_hang'], 'ma_quy_cach' => $store[$sku]['ma_quy_cach'],
                'don_gia_luc_dat' => $price,
            ]);
        }
        $this->login();
        $this->action('promotion_delete', ['id' => $id])->assertOk();
        $this->assertDatabaseMissing('quy_cach_khuyen_mai', ['ma_khuyen_mai' => $id]);
        $this->assertDatabaseHas('chi_tiet_don_hang', ['ma_don_hang' => $order['ma_don_hang'], 'don_gia_luc_dat' => 232000]);
    }

    public function test_confirm_retry_and_return_update_stock_exactly_once(): void
    {
        $stock = DB::table('quy_cach')->where('ma_quy_cach', 1)->value('so_luong_ton');
        $id = $this->checkout()->assertOk()->json('order.ma_don_hang');
        $this->login();
        $this->action('order_status', ['id' => $id, 'status' => 'da_xac_nhan'])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock - 2]);
        $this->action('order_status', ['id' => $id, 'status' => 'da_xac_nhan'])->assertUnprocessable();
        $this->action('order_status', ['id' => $id, 'status' => 'dang_giao'])->assertOk();
        $this->action('order_status', ['id' => $id, 'status' => 'giao_that_bai'])->assertUnprocessable();
        $this->action('order_status', ['id' => $id, 'status' => 'giao_that_bai', 'reason' => 'Hẹn giao lại'])->assertOk();
        $this->assertDatabaseHas('don_hang', ['ma_don_hang' => $id, 'hoan_kho_luc' => null]);
        $this->action('order_status', ['id' => $id, 'status' => 'da_huy'])->assertUnprocessable();
        $this->action('order_status', ['id' => $id, 'status' => 'dang_giao'])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock - 2]);
        $this->action('order_status', ['id' => $id, 'status' => 'giao_that_bai', 'reason' => 'Khách từ chối nhận'])->assertOk();
        $this->action('order_status', ['id' => $id, 'status' => 'da_hoan_hang'])->assertUnprocessable();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock - 2]);
        $this->action('order_status', ['id' => $id, 'status' => 'da_hoan_hang', 'da_nhan_du_hang_con_ban_duoc' => true])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock]);
        $this->action('order_status', ['id' => $id, 'status' => 'da_hoan_hang', 'da_nhan_du_hang_con_ban_duoc' => true])->assertUnprocessable();
    }

    public function test_pending_cancel_keeps_stock_and_confirmed_cancel_restores_it(): void
    {
        $stock = DB::table('quy_cach')->where('ma_quy_cach', 1)->value('so_luong_ton');
        $id = $this->checkout()->assertOk()->json('order.ma_don_hang');
        $this->login();
        $this->action('order_status', ['id' => $id, 'status' => 'da_huy'])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock]);
        $id = $this->checkout()->assertOk()->json('order.ma_don_hang');
        $this->action('order_status', ['id' => $id, 'status' => 'da_xac_nhan'])->assertOk();
        $this->action('order_status', ['id' => $id, 'status' => 'da_huy'])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock]);
    }

    public function test_confirmation_is_atomic_if_one_variant_becomes_insufficient(): void
    {
        $stock = DB::table('quy_cach')->where('ma_quy_cach', 1)->value('so_luong_ton');
        $id = $this->checkout(['cart' => [['ma_quy_cach' => 1, 'so_luong' => 2], ['ma_quy_cach' => 2, 'so_luong' => 1]]])
            ->assertOk()->json('order.ma_don_hang');
        DB::table('quy_cach')->where('ma_quy_cach', 2)->update(['so_luong_ton' => 0]);
        $this->login();
        $this->action('order_status', ['id' => $id, 'status' => 'da_xac_nhan'])->assertUnprocessable();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1, 'so_luong_ton' => $stock]);
        $this->assertDatabaseHas('don_hang', ['ma_don_hang' => $id, 'trang_thai' => 'cho_xac_nhan']);
    }

    public function test_otp_login_and_web_logout_clear_previous_orders(): void
    {
        $this->fakeOtp();
        $this->checkout()->assertOk()->assertJsonCount(1, 'db.don_hang');
        foreach (['0901111111', '0902222222'] as $phone) {
            $this->action('otp_request', compact('phone'))->assertOk();
            $this->action('otp_verify', ['phone' => $phone, 'code' => '123456'])->assertOk()
                ->assertJsonCount(0, 'db.don_hang')->assertJsonCount(0, 'db.chi_tiet_don_hang');
            $this->checkout()->assertOk()->assertJsonCount(1, 'db.don_hang');
        }
        $this->postJson('/tai-khoan/dang-xuat')->assertNoContent();
        $this->getJson('/api/store')->assertOk()->assertJsonCount(0, 'db.don_hang')
            ->assertJsonCount(0, 'db.chi_tiet_don_hang');
    }

    private function fakeOtp(): void
    {
        Http::preventStrayRequests();
        config(['services.otp.send_field' => 'success', 'services.otp.verify_field' => 'success']);
        Http::fake(fn ($request) => Http::response([
            'success' => str_ends_with($request->url(), '/create-otp') || $request['otp'] === '123456',
        ]));
    }

    public function test_otp_is_single_use_limited_and_does_not_leak_hmac(): void
    {
        $this->fakeOtp();
        $code = '123456';
        $phone = '0901111222';
        $this->action('otp_request', ['phone' => $phone])->assertOk()->assertJsonMissingPath('otpDemo');
        for ($i = 0; $i < 5; $i++) {
            $this->action('otp_verify', ['phone' => $phone, 'code' => '000000'])->assertUnprocessable();
        }
        $this->assertDatabaseHas('xac_thuc_otp', ['so_dien_thoai' => $phone, 'so_lan_thu' => 5]);
        $this->action('otp_verify', ['phone' => $phone, 'code' => $code])->assertUnprocessable();
        $phone = '0901111333';
        $this->action('otp_request', ['phone' => $phone])->assertOk()->assertJsonMissingPath('otpDemo');
        $this->action('otp_verify', ['phone' => $phone, 'code' => $code])->assertOk()->assertJsonCount(0, 'db.xac_thuc_otp');
        $this->action('otp_verify', ['phone' => $phone, 'code' => $code])->assertUnprocessable();
        $this->action('profile', ['ho_ten' => 'Khách thử OTP', 'email' => null, 'dia_chi' => 'Nha Trang'])->assertOk();
        $this->assertDatabaseHas('khach_hang', ['so_dien_thoai' => $phone, 'ho_ten' => 'Khách thử OTP']);
    }

    public function test_otp_transient_503_does_not_lock_phone_or_consume_verify_attempts(): void
    {
        Http::preventStrayRequests();
        config(['services.otp.url' => 'https://otp.invalid/sign-in']);
        Http::fake([
            'https://otp.invalid/sign-in/create-otp' => Http::sequence()
                ->push(['message' => 'Chưa gửi được OTP qua Zalo. Vui lòng thử lại sau.'], 503)
                ->push(['success' => true], 200),
            'https://otp.invalid/sign-in' => Http::sequence()
                ->push(['message' => 'Dịch vụ tạm gián đoạn.'], 503)
                ->push(['success' => true], 200),
        ]);

        $phone = '0901111444';
        $this->action('otp_request', ['phone' => $phone])->assertStatus(503);
        // Phone must not be locked by per-phone cooldown when provider failed to send
        $this->action('otp_request', ['phone' => $phone])->assertOk();

        $this->action('otp_verify', ['phone' => $phone, 'code' => '123456'])->assertStatus(503);
        $this->assertDatabaseHas('xac_thuc_otp', ['so_dien_thoai' => $phone, 'so_lan_thu' => 0]);

        $this->action('otp_verify', ['phone' => $phone, 'code' => '123456'])->assertOk();
    }

    public function test_stock_update_requires_expected_stock_and_rejects_stale_writes(): void
    {
        $this->login();
        $box = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ')->first();
        $change = ['id' => $box->ma_quy_cach, 'quantity' => 9];
        $this->action('stock_update', $change)->assertUnprocessable()->assertJsonValidationErrors('so_luong_ton_hien_tai');
        $this->action('stock_update', $change + ['so_luong_ton_hien_tai' => $box->so_luong_ton])->assertOk();
        $this->action('stock_update', [
            'id' => $box->ma_quy_cach, 'quantity' => 20, 'so_luong_ton_hien_tai' => $box->so_luong_ton,
        ])->assertStatus(409);
        $this->assertDatabaseHas('quy_cach', ['sku' => $box->sku, 'so_luong_ton' => 9]);
        $this->action('stock_update', $change + ['so_luong_ton_hien_tai' => 9])->assertOk();
    }

    public function test_stale_product_form_can_change_price_but_cannot_restore_sold_stock(): void
    {
        $this->login();
        $box = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ')->first();
        $id = $box->ma_san_pham;
        $product = DB::table('san_pham')->where('ma_san_pham', $id)->first();
        $form = DB::table('quy_cach')->where('ma_san_pham', $id)->get()->map(function ($variant) {
            $images = DB::table('anh_quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)
                ->orderBy('thu_tu')->pluck('duong_dan_anh')->all();

            return ['imageUrls' => $images, 'gia_ban' => $variant->gia_ban + 1000] + (array) $variant;
        })->all();

        $order = $this->checkout(['cart' => [['ma_quy_cach' => $box->ma_quy_cach, 'so_luong' => 2]]])
            ->assertOk()->json('order.ma_don_hang');
        $this->action('order_status', ['id' => $order, 'status' => 'da_xac_nhan'])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['sku' => $box->sku, 'so_luong_ton' => 10]);
        $this->action('product_save', [
            'product' => (array) $product, 'variants' => $form, 'promotionIds' => [], 'extraCategoryIds' => [],
        ])->assertOk();
        $this->assertDatabaseHas('quy_cach', ['sku' => $box->sku, 'gia_ban' => 291000, 'so_luong_ton' => 10]);
        $this->assertDatabaseHas('chi_tiet_don_hang', ['ma_don_hang' => $order, 'don_gia_luc_dat' => 290000]);
    }

    public function test_admin_catalogue_changes_are_persisted_and_variant_cannot_be_stolen(): void
    {
        $this->login();
        $payload = ['product' => ['ma_danh_muc' => 1, 'ten_san_pham' => 'Sản phẩm kiểm thử', 'slug' => 'san-pham-kiem-thu', 'hien_thi' => 1],
            'variants' => [['sku' => 'TEST-WEB', 'ten_quy_cach' => 'Hộp', 'thu_tu' => 0, 'gia_ban' => 100000,
                'so_luong_ton' => 5, 'hien_thi' => 1, 'imageUrls' => ['images/products/dt-ydp70/DSC08840.webp']]],
            'promotionIds' => [], 'extraCategoryIds' => []];
        $result = $this->action('product_save', $payload)->assertOk();
        $id = $result->json('maSanPham');
        $this->assertDatabaseHas('san_pham', ['ma_san_pham' => $id, 'slug' => 'san-pham-kiem-thu']);
        $payload['product']['ma_san_pham'] = $id;
        $payload['product']['ten_san_pham'] = 'Không được lưu';
        $payload['variants'][0]['ma_quy_cach'] = 1;
        $this->action('product_save', $payload)->assertUnprocessable();
        $this->assertDatabaseHas('san_pham', ['ma_san_pham' => $id, 'ten_san_pham' => 'Sản phẩm kiểm thử']);
        $this->action('product_delete', ['id' => $id])->assertOk();
        $this->assertDatabaseMissing('quy_cach', ['sku' => 'TEST-WEB']);
    }
}
