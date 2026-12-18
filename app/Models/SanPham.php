<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SanPham extends Model
{
    protected $table = 'san_pham';

    protected $primaryKey = 'ma_san_pham';

    public $timestamps = false;

    protected $fillable = [
        'slug', 'ma_danh_muc', 'ten_san_pham', 'thuong_hieu',
        'mo_ta', 'thanh_phan', 'cach_dung', 'khong_duong', 'hien_thi',
    ];

    protected $casts = ['hien_thi' => 'boolean', 'khong_duong' => 'boolean'];

    public function danhMucBoSung(): BelongsToMany
    {
        return $this->belongsToMany(DanhMuc::class, 'san_pham_danh_muc', 'ma_san_pham', 'ma_danh_muc');
    }

    public function quyCachs(): HasMany
    {
        return $this->hasMany(QuyCach::class, 'ma_san_pham')->orderBy('thu_tu')->orderBy('ma_quy_cach');
    }
}
