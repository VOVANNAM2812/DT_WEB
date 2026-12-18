<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StoreOrders
{
    public const TRANSITIONS = [
        'cho_xac_nhan' => ['da_xac_nhan', 'da_huy'],
        'da_xac_nhan' => ['dang_giao', 'da_huy'],
        'dang_giao' => ['hoan_tat', 'giao_that_bai'],
        'giao_that_bai' => ['dang_giao', 'da_hoan_hang'],
        'hoan_tat' => [], 'da_huy' => [], 'da_hoan_hang' => [],
    ];

    public function place(array $data, ?int $customerId): object
    {
        return DB::transaction(function () use ($data, $customerId) {
            $ids = array_column($data['cart'], 'ma_quy_cach');
            $variants = DB::table('quy_cach')->select('quy_cach.*')
                ->selectSub(VariantPricing::discount(), 'phan_tram_giam')
                ->whereIn('ma_quy_cach', $ids)->orderBy('ma_quy_cach')->lockForUpdate()->get()->keyBy('ma_quy_cach');
            $lines = [];
            $subtotal = 0;
            foreach ($data['cart'] as $item) {
                $variant = $variants->get($item['ma_quy_cach']);
                $product = $variant ? DB::table('san_pham')->where('ma_san_pham', $variant->ma_san_pham)->first() : null;
                if (! $variant || ! $product || ! $variant->hien_thi || ! $product->hien_thi || $variant->so_luong_ton < $item['so_luong']) {
                    throw ValidationException::withMessages(['cart' => 'Sản phẩm đã ẩn hoặc không còn đủ số lượng. Vui lòng kiểm tra lại giỏ hàng.']);
                }
                $price = VariantPricing::price($variant->gia_ban, $variant->phan_tram_giam);
                $lines[] = ['ma_quy_cach' => $variant->ma_quy_cach, 'ten_san_pham_luc_dat' => $product->ten_san_pham,
                    'ten_quy_cach_luc_dat' => $variant->ten_quy_cach, 'so_luong' => $item['so_luong'], 'don_gia_luc_dat' => $price];
                $subtotal += $price * $item['so_luong'];
            }
            $id = DB::table('don_hang')->insertGetId([
                'ma_tra_cuu' => 'DT'.now()->format('Ymd').Str::upper(Str::random(10)),
                'ma_khach_hang' => $customerId, 'ten_nguoi_nhan' => trim($data['ten_nguoi_nhan']),
                'so_dien_thoai_nhan' => $data['so_dien_thoai_nhan'], 'dia_chi_giao' => trim($data['dia_chi_giao']),
                'ghi_chu' => $data['ghi_chu'] ?? null,
                'phi_giao_hang' => $subtotal >= config('store.freeShippingThreshold') ? 0 : config('store.defaultShippingFee'),
                'trang_thai' => 'cho_xac_nhan',
            ], 'ma_don_hang');
            DB::table('chi_tiet_don_hang')->insert(array_map(fn ($line) => ['ma_don_hang' => $id, ...$line], $lines));

            return DB::table('don_hang')->where('ma_don_hang', $id)->first();
        }, 3);
    }

    public function transition(int $id, string $next, ?string $reason): void
    {
        DB::transaction(function () use ($id, $next, $reason) {
            $order = DB::table('don_hang')->where('ma_don_hang', $id)->lockForUpdate()->first();
            abort_unless($order, 404, 'Không tìm thấy đơn hàng.');
            if (! in_array($next, self::TRANSITIONS[$order->trang_thai] ?? [], true)) {
                throw ValidationException::withMessages(['trang_thai' => 'Không thể chuyển trạng thái này hoặc thao tác đã được thực hiện.']);
            }
            $lines = DB::table('chi_tiet_don_hang')->where('ma_don_hang', $id)->get();
            $variants = DB::table('quy_cach')->whereIn('ma_quy_cach', $lines->pluck('ma_quy_cach'))
                ->orderBy('ma_quy_cach')->lockForUpdate()->get()->keyBy('ma_quy_cach');
            $restore = ($next === 'da_huy' && $order->trang_thai === 'da_xac_nhan') || $next === 'da_hoan_hang';
            if ($next === 'da_xac_nhan') {
                foreach ($lines as $line) {
                    if (($variants->get($line->ma_quy_cach)?->so_luong_ton ?? -1) < $line->so_luong) {
                        throw ValidationException::withMessages(['trang_thai' => 'Không đủ tồn kho để xác nhận toàn bộ đơn.']);
                    }
                }
            }
            if ($next === 'da_xac_nhan' || $restore) {
                foreach ($lines as $line) {
                    $query = DB::table('quy_cach')->where('ma_quy_cach', $line->ma_quy_cach);
                    $restore ? $query->increment('so_luong_ton', $line->so_luong) : $query->decrement('so_luong_ton', $line->so_luong);
                }
            }
            $changes = ['trang_thai' => $next];
            if ($next === 'hoan_tat') {
                $changes['thu_cod_luc'] = now();
            }
            if ($next === 'giao_that_bai') {
                if (! trim($reason ?? '')) {
                    throw ValidationException::withMessages(['ly_do' => 'Vui lòng ghi lý do giao thất bại.']);
                }
                $changes += ['giao_that_bai_luc' => now(), 'ly_do_giao_that_bai' => trim($reason)];
            }
            if ($restore) {
                $changes['hoan_kho_luc'] = now();
            }
            DB::table('don_hang')->where('ma_don_hang', $id)->update($changes);
        }, 3);
    }
}
