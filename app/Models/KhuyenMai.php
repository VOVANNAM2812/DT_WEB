<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class KhuyenMai extends Model
{
    protected $table = 'khuyen_mai';

    protected $primaryKey = 'ma_khuyen_mai';

    public $timestamps = false;

    protected $fillable = ['ten_khuyen_mai', 'phan_tram_giam', 'ngay_bat_dau', 'ngay_ket_thuc'];

    public function quyCachs(): BelongsToMany
    {
        return $this->belongsToMany(QuyCach::class, 'quy_cach_khuyen_mai', 'ma_khuyen_mai', 'ma_quy_cach');
    }
}
