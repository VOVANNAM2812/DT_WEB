<?php

namespace Tests\Feature;

use Database\Seeders\FrontendDemoSeeder;
use Tests\TestCase;

abstract class StoreTestCase extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (getenv('DT_WEB_RUN_MYSQL_TESTS') !== '1') {
            $this->markTestSkipped('API integration tests need a separate dt_web_test_ database.');
        }
        if (config('database.default') !== 'mysql' || ! preg_match('/^dt_web_test_[a-z0-9_]+$/', config('database.connections.mysql.database'))) {
            throw new \RuntimeException('Chỉ chạy integration test trong database dt_web_test_ riêng.');
        }
        $this->artisan('migrate:fresh', ['--force' => true])->assertSuccessful();
        $this->seed(FrontendDemoSeeder::class);
    }

    protected function action(string $action, array $payload = [])
    {
        return $this->postJson('/api/store/action', compact('action', 'payload'));
    }

    protected function login(): void
    {
        $this->action('admin_login', ['username' => 'admin', 'password' => 'admin123'])->assertOk()->assertJsonPath('ok', true);
    }

    protected function checkout(array $extra = [])
    {
        return $this->action('checkout', $this->payload($extra));
    }

    protected function payload(array $extra = []): array
    {
        return [...[
            'ten_nguoi_nhan' => 'Khách thử nghiệm', 'so_dien_thoai_nhan' => '0900000000',
            'dia_chi_giao' => 'Địa chỉ dùng để kiểm thử, Nha Trang',
            'cart' => [['ma_quy_cach' => 1, 'so_luong' => 2]],
        ], ...$extra];
    }
}
