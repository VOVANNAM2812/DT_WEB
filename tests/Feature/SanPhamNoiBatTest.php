<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;

class SanPhamNoiBatTest extends StoreTestCase
{
    private const API = '/api/admin/san-pham-noi-bat';

    public function test_move_with_ties_and_stale_neighbour(): void
    {
        $this->login();
        $ids = [];
        foreach ([1, 2, 3] as $variant) {
            $ids[] = $this->postJson(self::API, ['ma_quy_cach' => $variant, 'thu_tu' => 1])
                ->assertCreated()->json('ma_noi_bat');
        }
        $url = self::API.'/'.$ids[1].'/di-chuyen';
        $up = ['huong' => 'len', 'ma_lien_ke' => $ids[0]];
        $this->patchJson($url, $up)->assertOk();
        $this->patchJson($url, $up)->assertConflict();
        $this->assertSame([2, 1, 3], array_column($this->getJson(self::API)->json(), 'ma_quy_cach'));
        $this->patchJson($url, ['huong' => 'xuong', 'ma_lien_ke' => $ids[0]])->assertOk();
        $this->assertSame([1, 2, 3], array_column($this->getJson(self::API)->json(), 'ma_quy_cach'));
    }

    public function test_only_admin_can_manage_featured_variants(): void
    {
        $this->getJson('/api/store')->assertOk()->assertJsonPath('db.san_pham_noi_bat', []);
        $this->getJson(self::API)->assertUnauthorized();
        $this->postJson(self::API, ['ma_quy_cach' => 1])->assertUnauthorized();
        $this->login();
        $id = $this->postJson(self::API, ['ma_quy_cach' => 1])->assertCreated()
            ->assertJsonPath('thu_tu', 0)->assertJsonPath('hien_thi', 1)->json('ma_noi_bat');
        $this->postJson(self::API, ['ma_quy_cach' => 1])->assertUnprocessable();
        $this->postJson(self::API, ['ma_quy_cach' => 999999])->assertUnprocessable();
        $this->postJson(self::API, ['ma_quy_cach' => 2, 'thu_tu' => -1])->assertUnprocessable();
        $item = self::API.'/'.$id;
        $this->patchJson($item, ['hien_thi' => 2])->assertUnprocessable();
        $this->patchJson($item, ['ma_quy_cach' => 2])->assertUnprocessable();
        $this->patchJson($item, ['thu_tu' => 7])->assertOk()->assertJsonPath('thu_tu', 7);
        $this->patchJson($item, ['hien_thi' => 0])->assertOk()->assertJsonPath('thu_tu', 7);
        $this->getJson(self::API)->assertOk()->assertJsonPath('0.quy_cach.ma_quy_cach', 1);
        $this->action('logout_admin')->assertOk();
        $this->patchJson($item, ['thu_tu' => 1])->assertUnauthorized();
        $this->deleteJson($item)->assertUnauthorized();
        $this->getJson('/api/store')->assertJsonCount(0, 'db.san_pham_noi_bat');
        $this->login();
        $this->patchJson($item, ['hien_thi' => 1])->assertOk();
        $this->getJson('/api/store')->assertJsonPath('db.san_pham_noi_bat.0.ma_quy_cach', 1);
        $this->deleteJson($item)->assertNoContent();
        $this->assertDatabaseHas('quy_cach', ['ma_quy_cach' => 1]);
        $this->assertDatabaseCount('san_pham_noi_bat', 0);
    }

    public function test_store_filters_before_limiting_and_restores_restocked_skus(): void
    {
        $ids = DB::table('quy_cach')->orderBy('ma_quy_cach')->limit(10)->pluck('ma_quy_cach');
        DB::table('san_pham')->update(['hien_thi' => 1]);
        DB::table('quy_cach')->update(['hien_thi' => 1, 'so_luong_ton' => 10]);
        foreach ($ids as $id) {
            DB::table('san_pham_noi_bat')->insert(['ma_quy_cach' => $id, 'thu_tu' => 1]);
        }
        DB::table('san_pham_noi_bat')->where('ma_quy_cach', $ids[9])->update(['thu_tu' => 0]);
        $first = DB::table('quy_cach')->where('ma_quy_cach', $ids[0]);
        $first->update(['so_luong_ton' => 0]);
        DB::table('quy_cach')->where('ma_quy_cach', $ids[1])->update(['hien_thi' => 0]);
        $shown = fn () => collect($this->getJson('/api/store')->assertOk()
            ->json('db.san_pham_noi_bat'))->pluck('ma_quy_cach')->all();
        $this->assertSame([$ids[9], ...$ids->slice(2, 7)], $shown());
        $first->update(['so_luong_ton' => 1]);
        $this->assertSame([$ids[9], $ids[0], ...$ids->slice(2, 6)], $shown());
        DB::table('san_pham')->where('ma_san_pham', $first->value('ma_san_pham'))->update(['hien_thi' => 0]);
        $this->assertNotContains($ids[0], $shown());
    }

    public function test_upgrade_and_cascade_for_a_single_variant(): void
    {
        $migration = require database_path('migrations/2026_12_23_000001_create_san_pham_noi_bat.php');
        $migration->down();
        $migration->up();
        $sku = DB::table('quy_cach')->where('sku', 'DT-YDP70HQ');
        $id = $sku->value('ma_quy_cach');
        DB::table('san_pham_noi_bat')->insert(['ma_quy_cach' => $id]);
        $migration->up();
        $this->assertDatabaseCount('san_pham_noi_bat', 1);
        $sku->delete();
        $this->assertDatabaseCount('san_pham_noi_bat', 0);
        $this->assertDatabaseHas('quy_cach', ['sku' => 'DT-YDP70']);
    }
}
