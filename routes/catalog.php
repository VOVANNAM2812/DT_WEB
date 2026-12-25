<?php

use App\Http\Controllers\AnhSanPhamController;
use App\Http\Controllers\DanhMucController;
use App\Http\Controllers\KhuyenMaiController;
use App\Http\Controllers\QuyCachController;
use App\Http\Controllers\SanPhamController;
use App\Http\Controllers\SanPhamNoiBatController;
use App\Http\Controllers\VoucherController;
use Illuminate\Support\Facades\Route;

Route::get('/danh-muc', [DanhMucController::class, 'index']);
Route::get('/san-pham', [SanPhamController::class, 'index']);
Route::get('/san-pham/{sanPham}', [SanPhamController::class, 'show']);

Route::prefix('admin')->name('admin.')->middleware('can:manage-catalog')->group(function () {
    Route::get('/voucher', [VoucherController::class, 'index']);
    Route::post('/voucher', [VoucherController::class, 'store']);
    Route::patch('/voucher/{id}', [VoucherController::class, 'update'])->whereNumber('id');
    Route::patch('/voucher/{id}/trang-thai', [VoucherController::class, 'toggle'])->whereNumber('id');
    Route::get('/san-pham-noi-bat', [SanPhamNoiBatController::class, 'index']);
    Route::post('/san-pham-noi-bat', [SanPhamNoiBatController::class, 'store']);
    Route::patch('/san-pham-noi-bat/{noiBat}', [SanPhamNoiBatController::class, 'update'])->whereNumber('noiBat');
    Route::patch('/san-pham-noi-bat/{noiBat}/di-chuyen', [SanPhamNoiBatController::class, 'move'])->whereNumber('noiBat');
    Route::delete('/san-pham-noi-bat/{noiBat}', [SanPhamNoiBatController::class, 'destroy'])->whereNumber('noiBat');
    Route::post('/danh-muc', [DanhMucController::class, 'save']);
    Route::put('/danh-muc/{danhMuc}', [DanhMucController::class, 'save']);
    Route::get('/san-pham', [SanPhamController::class, 'adminIndex'])->name('san-pham.index');
    Route::post('/san-pham', [SanPhamController::class, 'store']);
    Route::put('/san-pham/{sanPham}', [SanPhamController::class, 'update']);
    Route::patch('/san-pham/{sanPham}/an', [SanPhamController::class, 'hide']);
    Route::post('/san-pham/{sanPham}/quy-cach', [QuyCachController::class, 'store']);
    Route::put('/quy-cach/{quyCach}', [QuyCachController::class, 'update']);
    Route::patch('/quy-cach/{quyCach}/ton-kho', [QuyCachController::class, 'updateStock']);
    Route::post('/quy-cach/{quyCach}/anh', [AnhSanPhamController::class, 'store']);
    Route::delete('/quy-cach/{quyCach}/anh/{anh}', [AnhSanPhamController::class, 'destroy']);
    Route::get('/khuyen-mai', [KhuyenMaiController::class, 'index']);
    Route::post('/khuyen-mai', [KhuyenMaiController::class, 'save']);
    Route::put('/khuyen-mai/{khuyenMai}', [KhuyenMaiController::class, 'save']);
});
