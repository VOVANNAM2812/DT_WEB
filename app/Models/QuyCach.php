<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuyCach extends Model
{
    protected $table = 'quy_cach';

    protected $primaryKey = 'ma_quy_cach';

    public $timestamps = false;

    protected $fillable = ['sku', 'ten_quy_cach', 'thu_tu', 'gia_ban', 'so_luong_ton', 'hien_thi'];

    protected $casts = ['hien_thi' => 'boolean', 'gia_ban' => 'integer', 'so_luong_ton' => 'integer'];

    public function anhs(): HasMany
    {
        return $this->hasMany(AnhQuyCach::class, 'ma_quy_cach')->orderBy('thu_tu')->orderBy('ma_anh');
    }

    public function khuyenMais(): BelongsToMany
    {
        return $this->belongsToMany(KhuyenMai::class, 'quy_cach_khuyen_mai', 'ma_quy_cach', 'ma_khuyen_mai');
    }
}
