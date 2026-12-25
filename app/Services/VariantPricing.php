<?php

namespace App\Services;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class VariantPricing
{
    /** Correlated subquery for a row from quy_cach. */
    public static function discount(): Builder
    {
        $today = now('Asia/Ho_Chi_Minh')->toDateString();

        return DB::table('quy_cach_khuyen_mai as link')
            ->join('khuyen_mai as km', 'km.ma_khuyen_mai', '=', 'link.ma_khuyen_mai')
            ->whereColumn('link.ma_quy_cach', 'quy_cach.ma_quy_cach')
            ->where('km.ngay_bat_dau', '<=', $today)
            ->where('km.ngay_ket_thuc', '>=', $today)
            ->selectRaw('COALESCE(MAX(km.phan_tram_giam), 0)');
    }

    /** Keep integer rounding identical to price() for each outer quy_cach row. */
    public static function priceQuery(): Builder
    {
        $discount = self::discount();

        return DB::query()->selectRaw(
            'quy_cach.gia_ban - ((quy_cach.gia_ban * ('.$discount->toSql().')) DIV 100)',
            $discount->getBindings()
        );
    }

    public static function price(int $base, int $discount): int
    {
        return $base - intdiv($base * $discount, 100);
    }
}
