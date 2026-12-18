<?php

namespace App\Models;

use App\Enums\TrangThaiDonHang;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class DonHang extends Model
{
    protected $table = 'don_hang';

    protected $primaryKey = 'ma_don_hang';

    public $timestamps = false;

    public function chiTiet(): HasMany
    {
        return $this->hasMany(ChiTietDonHang::class, 'ma_don_hang')->orderBy('ma_quy_cach');
    }

    public function scopeTrongKhoang(Builder $query, array $filters, string $column = 'ngay_dat'): void
    {
        if (isset($filters['tu_ngay'])) {
            $query->where($column, '>=', $filters['tu_ngay']);
        }
        if (isset($filters['den_ngay'])) {
            $query->where($column, '<=', $filters['den_ngay'].' 23:59:59');
        }
    }

    public function thongTin(): array
    {
        $subtotal = $this->chiTiet->sum(fn ($line) => $line->so_luong * $line->don_gia_luc_dat);

        return [...$this->toArray(), 'tien_hang' => $subtotal, 'tong_tien' => $subtotal + $this->phi_giao_hang,
            'trang_thai_tiep_theo' => TrangThaiDonHang::from($this->trang_thai)->tiepTheo()];
    }
}
