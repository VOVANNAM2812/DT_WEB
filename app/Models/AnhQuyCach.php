<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class AnhQuyCach extends Model
{
    protected $table = 'anh_quy_cach';

    protected $primaryKey = 'ma_anh';

    public $timestamps = false;

    protected $fillable = ['duong_dan_anh'];

    protected $appends = ['url'];

    public function getUrlAttribute(): string
    {
        $path = $this->duong_dan_anh;
        if (preg_match('~^https?://~i', $path)) {
            return $path;
        }

        $path = ltrim($path, '/');
        $encoded = implode('/', array_map('rawurlencode', explode('/', $path)));
        if (str_starts_with($path, 'images/') || str_starts_with($path, 'uploads/catalog/')) {
            return asset($encoded);
        }

        return Storage::disk('public')->url($encoded);
    }
}
