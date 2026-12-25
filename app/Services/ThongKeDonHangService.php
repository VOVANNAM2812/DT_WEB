<?php

namespace App\Services;

use App\Enums\TrangThaiDonHang;
use App\Models\DonHang;
use Illuminate\Support\Facades\DB;

class ThongKeDonHangService
{
    public function tongHop(array $filters): array
    {
        $counts = DonHang::trongKhoang($filters)->groupBy('trang_thai')
            ->selectRaw('trang_thai, COUNT(*) as so_don')->pluck('so_don', 'trang_thai')->all();
        $counts += array_fill_keys(array_column(TrangThaiDonHang::cases(), 'value'), 0);

        $paid = DonHang::trongKhoang($filters, 'thu_cod_luc')
            ->where('trang_thai', TrangThaiDonHang::HoanTat->value)->whereNotNull('thu_cod_luc');
        // Cộng tiền hàng theo từng đơn trước, tránh nhân phí giao hàng với số dòng.
        $lines = DB::table('chi_tiet_don_hang')->groupBy('ma_don_hang')
            ->selectRaw('ma_don_hang, SUM(so_luong * don_gia_luc_dat) as tien_hang');
        $discounts = DB::table('don_hang_voucher')->groupBy('ma_don_hang')
            ->selectRaw("ma_don_hang, SUM(CASE WHEN nhom_voucher = 'tien_hang' THEN so_tien_giam ELSE 0 END) AS giam_hang,
                SUM(CASE WHEN nhom_voucher = 'van_chuyen' THEN so_tien_giam ELSE 0 END) AS giam_ship");
        $daily = (clone $paid)->joinSub($lines, 'ct', 'ct.ma_don_hang', '=', 'don_hang.ma_don_hang')
            ->leftJoinSub($discounts, 'vc', 'vc.ma_don_hang', '=', 'don_hang.ma_don_hang')
            ->selectRaw('DATE(thu_cod_luc) as ngay, COUNT(*) as so_don, SUM(tien_hang - COALESCE(giam_hang, 0)) as tien_hang, SUM(phi_giao_hang - COALESCE(giam_ship, 0)) as phi_giao_hang')
            ->groupByRaw('DATE(thu_cod_luc)')->orderBy('ngay')->get()
            ->map(fn ($row) => ['ngay' => $row->ngay, 'so_don' => $row->so_don,
                'tien_hang' => (int) $row->tien_hang, 'phi_giao_hang' => (int) $row->phi_giao_hang,
                'tong_cod' => (int) $row->tien_hang + (int) $row->phi_giao_hang]);
        $best = $paid->join('chi_tiet_don_hang as ct', 'ct.ma_don_hang', '=', 'don_hang.ma_don_hang')
            ->join('quy_cach as qc', 'qc.ma_quy_cach', '=', 'ct.ma_quy_cach')
            ->join('san_pham as sp', 'sp.ma_san_pham', '=', 'qc.ma_san_pham')
            ->selectRaw('sp.ma_san_pham, sp.ten_san_pham, CAST(SUM(ct.so_luong) AS UNSIGNED) as so_luong_ban, CAST(SUM(ct.so_luong * ct.don_gia_luc_dat) AS UNSIGNED) as tien_hang')
            ->groupBy('sp.ma_san_pham', 'sp.ten_san_pham')->orderByDesc('so_luong_ban')->orderBy('sp.ma_san_pham')->limit(10)->get();

        return [
            'tong_don' => array_sum($counts), 'theo_trang_thai' => $counts,
            'so_don_thu_cod' => $daily->sum('so_don'), 'tien_hang' => $daily->sum('tien_hang'),
            'phi_giao_hang' => $daily->sum('phi_giao_hang'), 'tong_cod' => $daily->sum('tong_cod'),
            'theo_ngay' => $daily, 'ban_chay' => $best,
        ];
    }
}
