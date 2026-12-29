<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SanPhamNoiBat extends Model
{
    public const HOME_LIMIT = 8;

    protected $table = 'san_pham_noi_bat';

    protected $primaryKey = 'ma_noi_bat';

    public $timestamps = false;

    protected $fillable = ['ma_quy_cach', 'thu_tu', 'hien_thi'];

    protected $casts = ['ma_quy_cach' => 'integer', 'thu_tu' => 'integer', 'hien_thi' => 'integer'];

    public function quyCach(): BelongsTo
    {
        return $this->belongsTo(QuyCach::class, 'ma_quy_cach');
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('thu_tu')->orderBy('ma_noi_bat');
    }

    public function scopeForStore(Builder $query): Builder
    {
        return $query->where('hien_thi', 1)
            ->whereHas('quyCach', fn (Builder $variants) => $variants
                ->where('hien_thi', 1)
                ->where('so_luong_ton', '>', 0)
                ->whereIn('ma_san_pham', SanPham::select('ma_san_pham')->where('hien_thi', 1)))
            ->ordered()->limit(self::HOME_LIMIT);
    }
}
