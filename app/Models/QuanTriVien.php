<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;

class QuanTriVien extends Authenticatable
{
    protected $table = 'quan_tri_vien';

    protected $primaryKey = 'ma_quan_tri_vien';

    public $timestamps = false;

    protected $hidden = ['mat_khau_bam'];

    protected $authPasswordName = 'mat_khau_bam';

    protected $casts = ['dang_hoat_dong' => 'boolean'];
}
