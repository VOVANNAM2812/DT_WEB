<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;

class TraCuuDonHangTest extends StoreTestCase
{
    public function test_lookup_is_scoped_to_code_and_phone_and_preserves_original_price(): void
    {
        $code = $this->checkout()->assertOk()->json('order.ma_tra_cuu');
        $this->checkout()->assertOk();
        $this->flushSession();
        DB::table('quy_cach')->where('ma_quy_cach', 1)->update(['gia_ban' => 90000]);
        $url = '/api/don-hang/tra-cuu';
        $this->postJson($url, ['code' => $code, 'phone' => '0900000001'])->assertNotFound();
        $this->postJson($url, ['code' => 'OTHER', 'phone' => '0900000000'])->assertNotFound();
        $this->getJson('/api/store')->assertJsonCount(0, 'db.don_hang');
        $this->postJson($url, ['code' => $code, 'phone' => '0900000000'])->assertOk()
            ->assertJsonPath('order.tong_tien', 104000)->assertJsonMissingPath('db');
        $this->getJson('/api/store')->assertJsonCount(1, 'db.don_hang')->assertJsonCount(1, 'db.chi_tiet_don_hang');
    }
}
