<?php

namespace Tests\Feature;

use Database\Seeders\SanPhamMauSeeder;
use Illuminate\Support\Facades\DB;

class CatalogQaTest extends StoreTestCase
{
    public function test_range_uses_highest_active_discount_and_integer_rounding_per_sku(): void
    {
        $sku = DB::table('quy_cach')->where('sku', 'DT-YDP70');
        $sku->update(['gia_ban' => 45001]);
        $today = today('Asia/Ho_Chi_Minh');
        foreach ([5, 10] as $percent) {
            $id = DB::table('khuyen_mai')->insertGetId([
                'ten_khuyen_mai' => 'QA '.$percent, 'phan_tram_giam' => $percent,
                'ngay_bat_dau' => $today, 'ngay_ket_thuc' => $today,
            ], 'ma_khuyen_mai');
            DB::table('quy_cach_khuyen_mai')->insert([
                'ma_quy_cach' => $sku->value('ma_quy_cach'), 'ma_khuyen_mai' => $id,
            ]);
        }
        $prices = fn ($query) => collect($this->getJson('/api/san-pham?'.$query)->assertOk()->json('data'))
            ->pluck('quy_cachs')->flatten(1)->pluck('gia_sau_giam', 'sku')->all();
        $this->assertSame(['DT-YDP70' => 40501], $prices('gia_tu=40501&gia_den=40501'));
        $this->assertArrayNotHasKey('DT-YDP70', $prices('gia_den=40500'));
        $higher = $prices('gia_tu=44000');
        $this->assertArrayNotHasKey('DT-YDP70', $higher);
        $this->assertSame(290000, $higher['DT-YDP70HQ']);
    }

    public function test_keyword_is_a_literal_substring(): void
    {
        $name = 'QA 100%_A\\B';
        DB::table('san_pham')->where('ma_san_pham', 1)->update(['ten_san_pham' => $name]);
        foreach (['%', '_', '\\', 'qa 100%_a\\b'] as $term) {
            $this->getJson('/api/san-pham?tu_khoa='.rawurlencode($term))->assertOk()
                ->assertJsonCount(1, 'data')->assertJsonPath('data.0.ten_san_pham', $name);
        }
    }

    public function test_seed_fills_missing_labels_and_preserves_edited_instructions(): void
    {
        $products = DB::table('san_pham')->get();
        $this->assertCount(9, $products);
        foreach ($products as $product) {
            $this->getJson('/api/san-pham/'.$product->ma_san_pham)->assertOk()
                ->assertJsonPath('thanh_phan', $product->thanh_phan)->assertJsonPath('cach_dung', $product->cach_dung);
            $this->assertNotEmpty($product->thanh_phan);
            $this->assertNotEmpty($product->cach_dung);
        }
        $row = $products->first();
        DB::table('san_pham')->where('ma_san_pham', $row->ma_san_pham)
            ->update(['thanh_phan' => null, 'cach_dung' => 'Giữ nguyên']);
        $this->seed(SanPhamMauSeeder::class);
        $this->assertDatabaseHas('san_pham', ['ma_san_pham' => $row->ma_san_pham,
            'thanh_phan' => $row->thanh_phan, 'cach_dung' => 'Giữ nguyên']);
    }
}
