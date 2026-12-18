<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class KhachHang extends Authenticatable
{
    protected $table = 'khach_hang';

    protected $primaryKey = 'ma_khach_hang';

    public $timestamps = false;

    protected $fillable = ['ho_ten', 'email', 'dia_chi'];
}
