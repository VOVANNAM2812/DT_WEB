<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;

class QuanLyDonHangTest extends StoreTestCase
{
    public function test_admin_guard_pagination_filters_and_disabled_account(): void
    {
        $id = $this->checkout()->json('order.ma_don_hang');
        $second = $this->checkout(['ten_nguoi_nhan' => 'Nam Demo'])->json('order');
        $url = '/api/admin/don-hang';
        foreach ([$url, "$url/$id", '/api/admin/thong-ke'] as $endpoint) {
            $this->getJson($endpoint)->assertUnauthorized();
        }
        $this->patchJson("$url/$id/trang-thai", ['status' => 'da_huy'])->assertUnauthorized();
        $this->login();
        $this->getJson($url.'?per_page=1')->assertOk()->assertJsonPath('orders.total', 2)
            ->assertJsonPath('orders.data.0.ma_don_hang', $second['ma_don_hang']);
        $this->getJson($url.'?tu_khoa=Nam&trang_thai=cho_xac_nhan')->assertJsonPath('orders.total', 1);
        $this->getJson($url.'?tu_khoa='.$second['ma_tra_cuu'])->assertJsonPath('orders.total', 1);
        $this->getJson($url.'?tu_khoa=0900000000')->assertJsonPath('orders.total', 2);
        $this->getJson($url.'?den_ngay=2000-01-01')->assertJsonPath('orders.total', 0);
        $this->getJson($url.'?tu_ngay=2026-12-17&den_ngay=2026-12-16')->assertUnprocessable();
        $this->getJson("$url/$id")->assertOk()->assertJsonPath('order.trang_thai_tiep_theo', ['da_xac_nhan', 'da_huy']);
        DB::table('quan_tri_vien')->update(['dang_hoat_dong' => 0]);
        $this->getJson($url)->assertUnauthorized();
    }

    public function test_cod_only_counts_completed_orders_once_and_uses_collection_date(): void
    {
        $cart = [['ma_quy_cach' => 1, 'so_luong' => 2], ['ma_quy_cach' => 2, 'so_luong' => 1]];
        $order = $this->postJson('/api/don-hang', $this->payload(compact('cart')))->assertOk()->json('order');
        $this->checkout();
        $id = $order['ma_don_hang'];
        DB::table('don_hang')->where('ma_don_hang', $id)->update(['ngay_dat' => '2020-01-01 00:00:00']);
        $url = "/api/admin/don-hang/$id/trang-thai";
        $this->login();
        $this->patchJson($url, ['status' => 'hoan_tat'])->assertUnprocessable();
        foreach (['da_xac_nhan', 'dang_giao', 'giao_that_bai', 'dang_giao', 'hoan_tat'] as $status) {
            $this->patchJson($url, ['status' => $status, 'reason' => 'Hẹn giao lại'])->assertOk()->assertJsonPath('order.trang_thai', $status);
        }
        $this->patchJson($url, ['status' => 'hoan_tat'])->assertUnprocessable();
        $this->getJson('/api/admin/thong-ke')->assertOk()->assertJsonPath('data.tong_don', 2)
            ->assertJsonCount(7, 'data.theo_trang_thai')->assertJsonPath('data.so_don_thu_cod', 1)
            ->assertJsonPath('data.tong_cod', $order['tong_tien'])->assertJsonPath('data.phi_giao_hang', $order['phi_giao_hang'])
            ->assertJsonPath('data.theo_ngay.0.tien_hang', $order['tien_hang'])->assertJsonStructure(['data' => ['ban_chay' => [['so_luong_ban']]]]);
        $this->getJson('/api/admin/thong-ke?den_ngay=2020-01-01')->assertOk()->assertJsonPath('data.tong_don', 1)
            ->assertJsonPath('data.tong_cod', 0);
    }
}
