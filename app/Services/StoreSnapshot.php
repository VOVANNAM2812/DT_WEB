<?php

namespace App\Services;

use App\Enums\TrangThaiDonHang;
use App\Models\SanPhamNoiBat;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class StoreSnapshot
{
    public function admin(Request $request): ?object
    {
        return AdminSession::current($request);
    }

    public function customer(Request $request): ?object
    {
        return DB::table('khach_hang')->where('ma_khach_hang', $request->session()->get('store.customer_id'))->first();
    }

    public function data(Request $request): array
    {
        $admin = $this->admin($request);
        $customer = $this->customer($request);
        $products = DB::table('san_pham')->when(! $admin, fn ($q) => $q->where('hien_thi', 1))->orderBy('ma_san_pham')->get();
        $variants = DB::table('quy_cach')->select('quy_cach.*')
            ->selectSub(VariantPricing::discount(), 'phan_tram_giam')
            ->whereIn('ma_san_pham', $products->pluck('ma_san_pham'))
            ->when(! $admin, fn ($q) => $q->where('hien_thi', 1))->orderBy('thu_tu')->orderBy('ma_quy_cach')->get();
        foreach ($variants as $variant) {
            $variant->phan_tram_giam = (int) $variant->phan_tram_giam;
            $variant->gia_sau_giam = VariantPricing::price($variant->gia_ban, $variant->phan_tram_giam);
        }
        $orders = DB::table('don_hang')->when(! $admin, function ($q) use ($request, $customer) {
            if ($customer) {
                $q->where('ma_khach_hang', $customer->ma_khach_hang);
            } else {
                $q->whereIn('ma_don_hang', $request->session()->get('store.guest_orders', []));
            }
        })->orderByDesc('ngay_dat')->orderByDesc('ma_don_hang')->get();
        $discounts = DB::table('don_hang_voucher')->whereIn('ma_don_hang', $orders->pluck('ma_don_hang'))->get()->groupBy('ma_don_hang');
        foreach ($orders as $order) {
            $order->vouchers = $discounts->get($order->ma_don_hang, []);
            $order->trang_thai_tiep_theo = $admin ? TrangThaiDonHang::from($order->trang_thai)->tiepTheo() : [];
        }
        $reviews = DB::table('danh_gia_san_pham')->whereIn('ma_san_pham', $products->pluck('ma_san_pham'))->get();
        $customers = $admin ? DB::table('khach_hang')->get() : DB::table('khach_hang')
            ->whereIn('ma_khach_hang', $reviews->pluck('ma_khach_hang'))->get(['ma_khach_hang', 'ho_ten'])
            ->map(fn ($c) => (object) [...(array) $c, 'so_dien_thoai' => '', 'email' => null, 'dia_chi' => null, 'xac_minh_so_dien_thoai_luc' => null]);
        if ($customer && ! $admin) {
            $customers = $customers->reject(fn ($c) => $c->ma_khach_hang === $customer->ma_khach_hang)->push($customer)->values();
        }
        $admins = $admin ? DB::table('quan_tri_vien')->get(['ma_quan_tri_vien', 'ten_dang_nhap', 'dang_hoat_dong', 'ngay_tao'])
            ->map(fn ($a) => (object) [...(array) $a, 'mat_khau_bam' => '']) : collect();

        return [
            'db' => [
                'danh_muc' => DB::table('danh_muc')->orderBy('ma_danh_muc')->get(),
                'san_pham' => $products,
                'san_pham_noi_bat' => SanPhamNoiBat::forStore()->get(),
                'quy_cach' => $variants,
                'san_pham_danh_muc' => DB::table('san_pham_danh_muc')->whereIn('ma_san_pham', $products->pluck('ma_san_pham'))->get(),
                'anh_quy_cach' => DB::table('anh_quy_cach')->whereIn('ma_quy_cach', $variants->pluck('ma_quy_cach'))->orderBy('thu_tu')->orderBy('ma_anh')->get(),
                'banner' => DB::table('banner')->when(! $admin, fn ($q) => $q->where('hien_thi', 1))->orderBy('thu_tu')->get(),
                'khuyen_mai' => DB::table('khuyen_mai')->get(),
                'quy_cach_khuyen_mai' => DB::table('quy_cach_khuyen_mai')
                    ->whereIn('ma_quy_cach', $variants->pluck('ma_quy_cach'))->get(),
                'san_pham_khuyen_mai' => StoreCatalog::commonPromotions()->whereIn('qc.ma_san_pham', $products->pluck('ma_san_pham'))->get(),
                'khach_hang' => $customers,
                'danh_gia_san_pham' => $reviews,
                'xac_thuc_otp' => [],
                'quan_tri_vien' => $admins,
                'don_hang' => $orders,
                'chi_tiet_don_hang' => DB::table('chi_tiet_don_hang')->whereIn('ma_don_hang', $orders->pluck('ma_don_hang'))->get(),
            ],
            'session' => ['currentAdminId' => $admin?->ma_quan_tri_vien, 'currentCustomerId' => $customer?->ma_khach_hang],
            'settings' => [
                ...config('store'),
                'otpEnabled' => str_starts_with((string) config('services.otp.url'), 'https://'),
            ],
            'stockReceipts' => $admin ? $request->session()->get('store.stock_receipts', []) : [],
            'csrfToken' => csrf_token(),
        ];
    }
}
