<?php

use App\Http\Controllers\AnhSanPhamController;
use App\Http\Controllers\DanhMucController;
use App\Http\Controllers\KhuyenMaiController;
use App\Http\Controllers\QuyCachController;
use App\Http\Controllers\SanPhamController;
use Illuminate\Support\Facades\Route;

Route::get('/danh-muc', [DanhMucController::class, 'index']);
Route::get('/san-pham', [SanPhamController::class, 'index']);
Route::get('/san-pham/{sanPham}', [SanPhamController::class, 'show']);

Route::prefix('admin')->name('admin.')->middleware('can:manage-catalog')->group(function () {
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
