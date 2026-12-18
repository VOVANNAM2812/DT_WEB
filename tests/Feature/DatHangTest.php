<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class DatHangTest extends StoreTestCase
{
    public function test_checkout_replay_and_conflicting_payload(): void
    {
        $this->getJson('/api/store')->assertOk();
        $this->withCredentials()->withCookie(config('session.cookie'), session()->getId());
        $headers = ['Idempotency-Key' => (string) Str::uuid()];
        $data = $this->payload() + ['phi_giao_hang' => 0, 'trang_thai' => 'hoan_tat'];
        $data['cart'][0]['don_gia_luc_dat'] = 1;
        $response = $this->postJson('/api/don-hang', $data, $headers)->assertOk()
            ->assertJsonPath('order.trang_thai', 'cho_xac_nhan')->assertJsonPath('order.tong_tien', 104000)
            ->assertJsonPath('order.chi_tiet.0.don_gia_luc_dat', 37000);
        $this->postJson('/api/don-hang', $data, $headers)->assertOk()
            ->assertJsonPath('order.ma_tra_cuu', $response->json('order.ma_tra_cuu'));
        $data['cart'][0]['so_luong']++;
        $this->postJson('/api/don-hang', $data, $headers)->assertConflict();
        $this->assertDatabaseCount('don_hang', 1);
    }

    public function test_invalid_carts_do_not_leave_partial_orders(): void
    {
        $item = $this->payload()['cart'][0];
        foreach ([[], [$item, $item], [['ma_quy_cach' => 1, 'so_luong' => 0]], [$item, ['ma_quy_cach' => 9999, 'so_luong' => 1]]] as $cart) {
            $this->postJson('/api/don-hang', $this->payload(['cart' => $cart]))->assertUnprocessable();
        }
        DB::table('quy_cach')->where('ma_quy_cach', 1)->update(['hien_thi' => 0]);
        $this->postJson('/api/don-hang', $this->payload())->assertUnprocessable();
        $this->assertDatabaseCount('don_hang', 0);
        $this->assertDatabaseCount('chi_tiet_don_hang', 0);
    }
}
