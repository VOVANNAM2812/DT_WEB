<?php

use App\Models\QuanTriVien;
use App\Services\AdminPassword;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Validation\ValidationException;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('admin:reset-password {username}', function () {
    $admin = QuanTriVien::where('ten_dang_nhap', $this->argument('username'))->first();
    if (! $admin) {
        $this->error('Không tìm thấy quản trị viên.');

        return 1;
    }

    try {
        AdminPassword::replace($admin, [
            'password' => $this->secret('Mật khẩu mới', false),
            'password_confirmation' => $this->secret('Nhập lại mật khẩu mới', false),
        ]);
    } catch (ValidationException $e) {
        $this->error($e->getMessage());

        return 1;
    }

    $this->info('Đã đặt lại mật khẩu. Các phiên quản trị cũ đã hết hiệu lực.');

    return 0;
})->purpose('Đặt lại mật khẩu quản trị trên máy chủ');
