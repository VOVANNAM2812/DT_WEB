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

    public function vouchers(): HasMany
    {
        return $this->hasMany(DonHangVoucher::class, 'ma_don_hang');
    }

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

        $goods = $this->vouchers->where('nhom_voucher', 'tien_hang')->sum('so_tien_giam');
        $shipping = $this->vouchers->where('nhom_voucher', 'van_chuyen')->sum('so_tien_giam');

        return [...$this->toArray(), 'tien_hang' => $subtotal, 'giam_tien_hang' => $goods,
            'giam_van_chuyen' => $shipping, 'tong_tien' => $subtotal + $this->phi_giao_hang - $goods - $shipping,
            'trang_thai_tiep_theo' => TrangThaiDonHang::from($this->trang_thai)->tiepTheo()];
    }
}
