<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

class GioHangTest extends StoreTestCase
{
    private const CART = '/api/gio-hang';

    private const PROVINCES = '/api/dia-chi/tinh-thanh';

    private const ITEM = ['ma_quy_cach' => 1, 'so_luong' => 2];

    public function test_cart_reprices_and_checks_stock(): void
    {
        $this->postJson(self::CART, self::ITEM + ['don_gia' => 1])->assertOk();
        $this->postJson(self::CART, self::ITEM)->assertJsonPath('cart.0.so_luong', 4);
        $this->patchJson(self::CART.'/1', ['so_luong' => 0])->assertUnprocessable();
        $this->patchJson(self::CART.'/1', ['so_luong' => 3])->assertOk();
        $variant = DB::table('quy_cach')->where('ma_quy_cach', 1);
        DB::table('quy_cach_khuyen_mai')->where('ma_quy_cach', 1)->delete();
        $variant->update(['gia_ban' => 40000, 'so_luong_ton' => 3]);
        $this->getJson(self::CART)->assertJsonPath('tam_tinh', 120000);
        $this->postJson(self::CART, self::ITEM)->assertUnprocessable();
        $variant->update(['so_luong_ton' => 1]);
        $this->getJson(self::CART)->assertJsonPath('hop_le', false)->assertJsonPath('tam_tinh', null);
        $variant->update(['hien_thi' => 0]);
        $this->patchJson(self::CART.'/1', ['so_luong' => 1])->assertUnprocessable();
        $this->deleteJson(self::CART.'/1')->assertJsonCount(0, 'cart');
    }

    public function test_receiver_and_address_cache(): void
    {
        Http::fakeSequence()->push([['code' => 56, 'name' => 'Khánh Hòa']])
            ->push(['wards' => [['code' => 22333, 'name' => 'Bắc Nha Trang', 'province_code' => 56]]])->pushStatus(503);
        $this->getJson(self::PROVINCES)->assertJsonPath('data.0.code', 56);
        $this->getJson(self::PROVINCES.'/56/phuong-xa')->assertJsonPath('data.0.code', 22333);
        $this->getJson(self::PROVINCES.'/99/phuong-xa')->assertUnprocessable();
        $data = ['ten_nguoi_nhan' => 'Phi', 'so_dien_thoai_nhan' => '0900000000', 'ma_tinh' => 56, 'ma_xa' => 22333, 'dia_chi_chi_tiet' => '12 A'];
        $url = self::CART.'/thong-tin-giao-hang';
        $this->putJson($url, $data)->assertOk();
        $this->putJson($url, ['ma_xa' => 123] + $data)->assertJsonValidationErrors('ma_xa');
        $this->getJson(self::CART)->assertJsonPath('thong_tin_giao_hang.dia_chi_giao', '12 A, Bắc Nha Trang, Khánh Hòa');
        Http::assertSentCount(2);
        $this->deleteJson(self::CART)->assertJsonPath('thong_tin_giao_hang', null);
        $this->travel(8)->days();
        $this->getJson(self::PROVINCES)->assertJsonPath('data.0.code', 56);
        Http::assertSentCount(3);
    }

    public function test_bad_upstream_is_not_cached(): void
    {
        Http::fakeSequence()->push('invalid')->pushStatus(503);
        $this->getJson(self::PROVINCES)->assertStatus(503);
        $this->getJson(self::PROVINCES)->assertStatus(503);
        Http::assertSentCount(2);
    }

    public function test_cart_checkout_replay_and_failure(): void
    {
        $this->postJson(self::CART, ['so_luong' => 3] + self::ITEM)->assertOk();
        $this->checkout(['dia_chi_giao' => ''])->assertUnprocessable();
        $this->getJson(self::CART)->assertJsonPath('cart.0.so_luong', 3);
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
        $before = DB::table('don_hang')->count();
        $headers = ['Idempotency-Key' => (string) Str::uuid()];
        for ($i = 0; $i < 2; $i++) {
            $this->postJson('/api/don-hang', $this->payload(), $headers)->assertOk();
            $this->getJson(self::CART)->assertJsonPath('cart.0.so_luong', 1);
        }
        $this->assertDatabaseCount('don_hang', $before + 1);
        $this->checkout()->assertOk();
        $this->getJson(self::CART)->assertJsonCount(0, 'cart');
    }

    public function test_guest_cart_survives_login_but_not_account_switch_or_logout(): void
    {
        config(['services.otp.send_field' => 'success', 'services.otp.verify_field' => 'success']);
        Http::fake(fn () => Http::response(['success' => true]));
        $this->postJson(self::CART, self::ITEM)->assertOk();
        foreach (['0901111111', '0902222222'] as $index => $phone) {
            $this->action('otp_request', compact('phone'))->assertOk();
            $this->action('otp_verify', ['phone' => $phone, 'code' => '123456'])->assertOk();
            $this->getJson(self::CART)->assertJsonCount(1 - $index, 'cart');
        }
        $this->postJson(self::CART, self::ITEM)->assertOk();
        $this->action('logout_customer')->assertOk();
        $this->getJson(self::CART)->assertJsonCount(0,'cart');
    }
}
