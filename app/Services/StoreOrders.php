<?php

namespace App\Services;

use App\Enums\TrangThaiDonHang;
use App\Http\Requests\DatHangRequest;
use App\Http\Requests\TraCuuDonHangRequest;
use App\Models\DonHang;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StoreOrders
{
    public function __construct(private StoreSnapshot $snapshot) {}

    public function checkout(DatHangRequest $request): DonHang
    {
        $data = $request->validated();
        $customerId = $this->snapshot->customer($request)?->ma_khach_hang;
        $replayed = false;
        $key = $request->header('Idempotency-Key');
        if ($key === null) {
            $order = $this->place($data, $customerId);
        } else {
            Validator::validate(['key' => $key], ['key' => 'required|uuid']);
            $cacheKey = 'checkout:'.hash('sha256', $request->session()->getId().':'.$key);
            $fingerprint = hash('sha256', json_encode([$customerId, $data], JSON_THROW_ON_ERROR));
            $order = Cache::lock($cacheKey.':lock', 60)->get(function () use ($cacheKey, $fingerprint, $data, $customerId, &$replayed) {
                $previous = Cache::get($cacheKey);
                if ($previous) {
                    abort_if($previous['hash'] !== $fingerprint, 409, 'Khóa đặt hàng đã dùng cho nội dung khác.');

                    $replayed = true;
                    return DonHang::where('ma_tra_cuu', $previous['code'])->firstOrFail();
                }
                $result = $this->place($data, $customerId);
                Cache::put($cacheKey, ['hash' => $fingerprint, 'code' => $result->ma_tra_cuu], now()->addMinutes(15));

                return $result;
            });
            abort_unless($order, 409, 'Yêu cầu đang được xử lý. Vui lòng thử lại với cùng khóa.');
        }

        if (! $replayed) {
            $selected = $request->session()->get('gio_hang.voucher', []);
            $request->session()->put('gio_hang.voucher', array_diff($selected, $data['voucher_ids'] ?? []));
        }
        $items = $request->session()->get('gio_hang.items', []);
        if (! $replayed && $items) {
            foreach ($data['cart'] as $line) {
                $id = $line['ma_quy_cach'];
                if (isset($items[$id]) && ($items[$id] -= $line['so_luong']) <= 0) {
                    unset($items[$id]);
                }
            }
            $request->session()->put('gio_hang.items', $items);
            if (! $items) {
                $request->session()->forget('gio_hang.voucher');
            }
        }

        return $this->remember($request, $order);
    }

    public function lookup(TraCuuDonHangRequest $request): DonHang
    {
        $data = $request->validated();
        $order = DonHang::where('ma_tra_cuu', $data['code'])->where('so_dien_thoai_nhan', $data['phone'])->first();
        abort_unless($order, 404, 'Mã đơn và số điện thoại không khớp.');

        return $this->remember($request, $order);
    }

    private function remember(Request $request, DonHang $order): DonHang
    {
        if ($request->session()->hasAny(['store.customer_id', 'store.admin_id'])) {
            return $order;
        }

        $ids = $request->session()->get('store.guest_orders', []);
        $request->session()->put('store.guest_orders', array_slice([...array_diff($ids, [$order->getKey()]), $order->getKey()], -20));

        return $order;
    }

    private function place(array $data, ?int $customerId): DonHang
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
                'phi_giao_hang' => Vouchers::shipping($subtotal),
                'trang_thai' => 'cho_xac_nhan',
            ], 'ma_don_hang');
            DB::table('chi_tiet_don_hang')->insert(array_map(fn ($line) => ['ma_don_hang' => $id, ...$line], $lines));

            Vouchers::redeem($id, $subtotal, $data['voucher_ids'] ?? []);

            return DonHang::findOrFail($id);
        }, 3);
    }

    public function transition(int $id, string $next, ?string $reason, bool $received = false): void
    {
        DB::transaction(function () use ($id, $next, $reason, $received) {
            $order = DB::table('don_hang')->where('ma_don_hang', $id)->lockForUpdate()->first();
            abort_unless($order, 404, 'Không tìm thấy đơn hàng.');
            if (! in_array(TrangThaiDonHang::tryFrom($next), TrangThaiDonHang::from($order->trang_thai)->tiepTheo(), true)) {
                throw ValidationException::withMessages(['trang_thai' => 'Không thể chuyển trạng thái này hoặc thao tác đã được thực hiện.']);
            }
            $lines = DB::table('chi_tiet_don_hang')->where('ma_don_hang', $id)->get();
            if ($lines->isEmpty()) {
                throw ValidationException::withMessages(['trang_thai' => 'Đơn không có sản phẩm.']);
            }
            if ($next === 'da_hoan_hang' && ! $received) {
                throw ValidationException::withMessages(['da_nhan_du_hang_con_ban_duoc' => 'Chưa xác nhận đã nhận đủ hàng còn bán được.']);
            }
            $variants = DB::table('quy_cach')->whereIn('ma_quy_cach', $lines->pluck('ma_quy_cach'))
                ->orderBy('ma_quy_cach')->lockForUpdate()->get()->keyBy('ma_quy_cach');
            $restore = ($next === 'da_huy' && $order->trang_thai === 'da_xac_nhan') || $next === 'da_hoan_hang';
            if (($restore && $order->hoan_kho_luc !== null) || ($next === 'hoan_tat' && $order->thu_cod_luc !== null)) {
                throw ValidationException::withMessages(['trang_thai' => 'Đã hoàn kho hoặc thu COD cho đơn này.']);
            }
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
            if (in_array($next, ['da_huy', 'da_hoan_hang'], true)) {
                Vouchers::release($id);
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
