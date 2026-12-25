<?php

use App\Http\Controllers\AdminKhachHangController;
use App\Http\Controllers\AdminSessionController;
use App\Http\Controllers\DiaChiController;
use App\Http\Controllers\DonHangController;
use App\Http\Controllers\GioHangController;
use App\Http\Controllers\HoSoController;
use App\Http\Controllers\ProductImageUploadController;
use App\Http\Controllers\StoreController;
use App\Http\Middleware\RequireStoreAccount;
use App\Http\Middleware\RequireStoreAdmin;
use Illuminate\Support\Facades\Route;

Route::prefix('api/dia-chi/tinh-thanh')->controller(DiaChiController::class)->middleware('throttle:60,1')->group(function () {
    Route::get('/', 'index');
    Route::get('{maTinh}/phuong-xa', 'wards')->where('maTinh', '[0-9]{1,2}');
});

Route::prefix('api/gio-hang')->controller(GioHangController::class)->middleware('throttle:120,1')->group(function () {
    Route::get('voucher', 'vouchers')->block();
    Route::post('voucher', 'selectVoucher')->block();
    Route::delete('voucher/{id}', 'removeVoucher')->whereNumber('id')->block();
    Route::post('tinh-tien', 'vouchers')->block();
    Route::get('/', 'index')->block();
    Route::post('/', 'add')->block();
    Route::patch('{maQuyCach}', 'update')->where('maQuyCach', '[0-9]{1,18}')->block();
    Route::delete('{maQuyCach}', 'remove')->where('maQuyCach', '[0-9]{1,18}')->block();
    Route::delete('/', 'clear')->block();
    Route::put('thong-tin-giao-hang', 'receiver')->block(20, 15);
});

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

Route::prefix('api')->group(__DIR__.'/catalog.php');

Route::prefix('api/admin')->middleware(RequireStoreAdmin::class)->group(function () {
    Route::post('/upload-product-images', [ProductImageUploadController::class, 'store']);
    Route::get('/khach-hang', [AdminKhachHangController::class, 'index']);
    Route::get('/khach-hang/{khachHang}', [AdminKhachHangController::class, 'show'])->whereNumber('khachHang');
    Route::get('/khach-hang/{khachHang}/don-hang/{maDonHang}', [AdminKhachHangController::class, 'order'])
        ->whereNumber(['khachHang', 'maDonHang']);
});

Route::prefix('admin')->name('admin.')->group(function () {
    Route::view('/dang-nhap', 'app')->name('login');
    Route::post('/dang-nhap', [AdminSessionController::class, 'store'])->middleware('throttle:5,1')->name('login.store');

    Route::middleware(RequireStoreAccount::class.':admin')->group(function () {
        Route::view('/doi-mat-khau', 'admin.password')->name('password');
        Route::post('/doi-mat-khau', [AdminSessionController::class, 'changePassword'])
            ->name('password.update');
        Route::post('/dang-xuat', [AdminSessionController::class, 'destroy']);
    });
});

Route::prefix('tai-khoan')->middleware(RequireStoreAccount::class.':customer')->group(function () {
    Route::get('/ho-so', [HoSoController::class, 'show']);
    Route::patch('/ho-so', [HoSoController::class, 'update']);
    Route::post('/dang-xuat', [HoSoController::class, 'logout']);
});

// React handles browser navigation. Unknown API endpoints must still return 404.
Route::view('/{path?}', 'app')->where('path', '^(?!api(?:/|$)).*');
