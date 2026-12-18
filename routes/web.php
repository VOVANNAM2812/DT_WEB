<?php

use App\Http\Controllers\AdminKhachHangController;
use App\Http\Controllers\AdminSessionController;
use App\Http\Controllers\DonHangController;
use App\Http\Controllers\HoSoController;
use App\Http\Controllers\StoreController;
use App\Http\Middleware\RequireStoreAccount;
use App\Http\Middleware\RequireStoreAdmin;
use Illuminate\Support\Facades\Route;

Route::get('/api/store', [StoreController::class, 'index'])->middleware('throttle:120,1');
Route::post('/api/store/action', [StoreController::class, 'action'])->middleware('throttle:120,1');
Route::controller(DonHangController::class)->prefix('api')->middleware('throttle:120,1')->group(function () {
    Route::post('don-hang', 'store');
    Route::post('don-hang/tra-cuu', 'lookup');
    Route::prefix('admin')->middleware(RequireStoreAdmin::class)->group(function () {
        Route::get('don-hang', 'index');
        Route::get('don-hang/{id}', 'show')->whereNumber('id');
        Route::patch('don-hang/{id}/trang-thai', 'update')->whereNumber('id');
        Route::get('thong-ke', 'statistics');
    });
});

Route::view('/', 'welcome');

Route::prefix('admin')->name('admin.')->group(function () {
    Route::view('/dang-nhap', 'admin.login')->name('login');
    Route::post('/dang-nhap', [AdminSessionController::class, 'store'])->middleware('throttle:5,1')->name('login.store');

    Route::middleware(RequireStoreAccount::class.':admin')->group(function () {
        Route::view('/doi-mat-khau', 'admin.password')->name('password');
        Route::post('/doi-mat-khau', [AdminSessionController::class, 'changePassword'])
            ->name('password.update');
        Route::post('/dang-xuat', [AdminSessionController::class, 'destroy']);
        Route::get('/khach-hang', [AdminKhachHangController::class, 'index']);
        Route::get('/khach-hang/{khachHang}', [AdminKhachHangController::class, 'show'])->whereNumber('khachHang');
        Route::get('/khach-hang/{khachHang}/don-hang/{maDonHang}', [AdminKhachHangController::class, 'order'])
            ->whereNumber(['khachHang', 'maDonHang']);
    });
});

Route::prefix('tai-khoan')->middleware(RequireStoreAccount::class.':customer')->group(function () {
    Route::get('/ho-so', [HoSoController::class, 'show']);
    Route::patch('/ho-so', [HoSoController::class, 'update']);
    Route::post('/dang-xuat', [HoSoController::class, 'logout']);
});
