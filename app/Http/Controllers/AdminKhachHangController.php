<?php

namespace App\Http\Controllers;

use App\Models\KhachHang;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminKhachHangController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = $request->validate([
            'q' => ['nullable', 'string', 'max:150'],
        ]);

        $customers = KhachHang::query()->select('ma_khach_hang', 'ho_ten', 'so_dien_thoai');
        if (isset($query['q'])) {
            $term = strtr($query['q'], ['!' => '!!', '%' => '!%', '_' => '!_']);
            $customers->where(function ($customers) use ($term) {
                $customers->whereRaw("ho_ten LIKE ? ESCAPE '!'", ['%'.$term.'%'])
                    ->orWhereRaw("so_dien_thoai LIKE ? ESCAPE '!'", [$term.'%']);
            });
        }

        return response()->json($customers->orderByDesc('ma_khach_hang')->paginate(20)->withQueryString());
    }

    public function show(KhachHang $khachHang): JsonResponse
    {
        $orders = $this->ordersFor($khachHang)->select(
            'ma_don_hang', 'ma_tra_cuu', 'trang_thai', 'phi_giao_hang', 'ngay_dat', 'thu_cod_luc'
        )->orderByDesc('ngay_dat')->orderByDesc('ma_don_hang')->paginate(20);

        return response()->json(['khach_hang' => $khachHang, 'don_hang' => $orders]);
    }

    public function order(KhachHang $khachHang, int $maDonHang): JsonResponse
    {
        $order = $this->ordersFor($khachHang)->where('ma_don_hang', $maDonHang)->first();
        abort_if($order === null, 404);

        $items = DB::table('chi_tiet_don_hang')->where('ma_don_hang', $maDonHang)
            ->orderBy('ma_quy_cach')->get();

        $order->vouchers = DB::table('don_hang_voucher')->where('ma_don_hang', $maDonHang)->get();

        return response()->json(['don_hang' => $order, 'chi_tiet' => $items]);
    }

    private function ordersFor(KhachHang $khachHang): Builder
    {
        return DB::table('don_hang')->where('ma_khach_hang', $khachHang->getKey());
    }
}
