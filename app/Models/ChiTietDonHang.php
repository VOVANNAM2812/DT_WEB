<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

// Chỉ đọc qua DonHang::chiTiet(). Bảng có khóa chính ghép nên ghi bằng Query Builder.
class ChiTietDonHang extends Model
{
    protected $table = 'chi_tiet_don_hang';

    protected $primaryKey = null;

    public $incrementing = false;

    public $timestamps = false;
}
