<?php

namespace Tests\Feature;

use App\Services\StoreSnapshot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AdminPasswordTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'auth_test', 'database.connections.auth_test' => [
            'driver' => 'sqlite', 'database' => ':memory:',
        ]]);
        DB::statement('CREATE TABLE quan_tri_vien (ma_quan_tri_vien INTEGER PRIMARY KEY, ten_dang_nhap TEXT UNIQUE, mat_khau_bam TEXT, dang_hoat_dong INTEGER DEFAULT 1)');
        DB::table('quan_tri_vien')->insert(['ten_dang_nhap' => 'phi', 'mat_khau_bam' => Hash::make('old-pass')]);
    }

    private function login(string $password = 'old-pass')
    {
        return $this->postJson('/admin/dang-nhap', ['ten_dang_nhap' => 'phi', 'password' => $password]);
    }

    private function change(array $override = [])
    {
        return $this->postJson('/admin/doi-mat-khau', $override + [
            'current_password' => 'old-pass', 'password' => 'new-pass', 'password_confirmation' => 'new-pass',
        ]);
    }

    public function test_change_rejects_guest_customer_wrong_password_and_invalid_replacements(): void
    {
        $this->change()->assertUnauthorized();
        $this->withSession(['store.customer_id' => 7]);
        $this->change()->assertUnauthorized();
        $this->login()->assertOk();
        $this->get('/admin/doi-mat-khau')->assertOk()->assertSee('phi');
        $this->change(['current_password' => 'wrong'])->assertJsonValidationErrors('current_password');
        $this->change(['password_confirmation' => 'wrong'])->assertJsonValidationErrors('password');
        foreach (['short', 'old-pass', str_repeat('ố', 25)] as $password) {
            $this->change(['password' => $password, 'password_confirmation' => $password])->assertJsonValidationErrors('password');
        }
        $this->change()->assertStatus(429);
        $this->assertTrue(Hash::check('old-pass', DB::table('quan_tri_vien')->value('mat_khau_bam')));
    }

    public function test_change_rejects_a_non_string_password(): void
    {
        $this->login()->assertOk();
        $password = ['invalid'];
        $this->change(['password' => $password, 'password_confirmation' => $password])
            ->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    public function test_change_revokes_web_and_store_access_and_preserves_customer(): void
    {
        $this->withSession(['store.customer_id' => 7]);
        $this->login()->assertOk();
        $old = session('store');
        $this->assertSame('phi', app(StoreSnapshot::class)->admin(request())->ten_dang_nhap);
        $this->change(['id' => 99])->assertNoContent()->assertSessionMissing('store.admin_id')->assertSessionHas('store.customer_id', 7);
        $this->withSession(['store' => $old])->getJson('/admin/doi-mat-khau')->assertUnauthorized();
        $this->withSession(['store' => $old])->postJson('/api/store/action', ['action' => 'admin_add', 'payload' => []])->assertUnauthorized();
        $this->login()->assertUnprocessable();
        $this->login('new-pass')->assertOk();
        $this->postJson('/admin/dang-xuat')->assertNoContent();
        $this->getJson('/admin/doi-mat-khau')->assertUnauthorized();
    }

    public function test_store_login_can_change_password_on_web_and_only_new_password_works(): void
    {
        // Skip catalogue queries while exercising the real store login and session checks.
        $this->partialMock(StoreSnapshot::class)->shouldReceive('data')->twice()->andReturn([]);
        $login = fn ($password) => $this->postJson('/api/store/action', [
            'action' => 'admin_login', 'payload' => ['username' => 'phi', 'password' => $password],
        ]);
        $login('old-pass')->assertOk();
        $this->post('/admin/doi-mat-khau', [
            'current_password' => 'old-pass', 'password' => 'new-pass', 'password_confirmation' => 'new-pass',
        ])->assertRedirect('/admin/dang-nhap')->assertSessionMissing('store.admin_id');
        $login('old-pass')->assertUnprocessable();
        $login('new-pass')->assertOk();
        $this->get('/admin/doi-mat-khau')->assertOk();
    }

    public function test_cli_reset_validates_and_revokes_existing_session(): void
    {
        $this->login()->assertOk();
        $this->artisan('admin:reset-password nobody')->assertFailed();
        foreach (['wrong', 'reset-pass'] as $confirmation) {
            $this->artisan('admin:reset-password phi')
                ->expectsQuestion('Mật khẩu mới', 'reset-pass')
                ->expectsQuestion('Nhập lại mật khẩu mới', $confirmation)
                ->assertExitCode($confirmation === 'wrong' ? 1 : 0);
        }
        $this->getJson('/admin/doi-mat-khau')->assertUnauthorized();
        $this->login()->assertUnprocessable();
        $this->login('reset-pass')->assertOk();
    }

    public function test_reset_does_not_unlock_disabled_admin(): void
    {
        $this->login()->assertOk();
        DB::table('quan_tri_vien')->update(['dang_hoat_dong' => 0]);
        $this->change()->assertUnauthorized();
        $this->artisan('admin:reset-password phi')
            ->expectsQuestion('Mật khẩu mới', 'reset-pass')
            ->expectsQuestion('Nhập lại mật khẩu mới', 'reset-pass')->assertSuccessful();
        $this->assertTrue(Hash::check('reset-pass', DB::table('quan_tri_vien')->value('mat_khau_bam')));
        $this->login('reset-pass')->assertUnprocessable();
    }
}
