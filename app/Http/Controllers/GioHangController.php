<?php

namespace App\Http\Controllers;

use App\Services\VariantPricing;
use App\Services\VietnamAddress;
use App\Services\Vouchers;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class GioHangController
{
    private function variants(array $ids)
    {
        return DB::table('quy_cach')->join('san_pham as sp', 'sp.ma_san_pham', '=', 'quy_cach.ma_san_pham')
            ->where('sp.hien_thi', 1)->where('quy_cach.hien_thi', 1)->whereIn('ma_quy_cach', $ids)
            ->select('ma_quy_cach', 'sku', 'ten_san_pham', 'ten_quy_cach', 'so_luong_ton', 'gia_ban')
            ->selectSub(VariantPricing::discount(), 'phan_tram_giam')->get()->keyBy('ma_quy_cach');
    }

    private function cart(Request $request): array
    {
        $items = $request->session()->get('gio_hang.items', []);
        $variants = $this->variants(array_keys($items));
        $cart = [];
        $total = 0;
        $valid = ! empty($items);
        foreach ($items as $id => $qty) {
            $variant = $variants->get($id);
            $price = $variant ? VariantPricing::price($variant->gia_ban, $variant->phan_tram_giam) : null;
            $available = $variant && $variant->so_luong_ton >= $qty;
            $valid = $valid && $available;
            $cart[] = ['ma_quy_cach' => $id, 'so_luong' => $qty, 'quy_cach' => $variant, 'don_gia' => $price, 'hop_le' => $available];
            $total += $price * $qty;
        }

        return ['cart' => $cart, 'tam_tinh' => $valid || ! $items ? $total : null, 'hop_le' => $valid,
            'thong_tin_giao_hang' => $request->session()->get('gio_hang.receiver')];
    }

    public function index(Request $request): JsonResponse
    {
        return response()->json($this->cart($request))->header('Cache-Control', 'private, no-store');
    }

    public function vouchers(Request $request): JsonResponse
    {
        $subtotal = $this->cart($request)['tam_tinh'] ?? 0;
        $selected = $request->session()->get('gio_hang.voucher', []);

        return response()->json(Vouchers::preview($subtotal, $selected))->header('Cache-Control', 'private, no-store');
    }

    public function selectVoucher(Request $request): JsonResponse
    {
        $input = $request->validate(['ma_voucher' => 'required_without:ma_ap_dung|integer|min:1|prohibits:ma_ap_dung',
            'ma_ap_dung' => 'required_without:ma_voucher|string|max:32']);
        $v = DB::table('voucher')->where($input)->where('hien_thi', 1)->first();
        if (! $v) {
            throw ValidationException::withMessages(['voucher' => 'Không tìm thấy voucher.']);
        }
        $info = Vouchers::evaluate($v, $this->cart($request)['tam_tinh'] ?? 0);
        if ($info['ly_do']) {
            throw ValidationException::withMessages(['voucher' => $info['ly_do']]);
        }
        $request->session()->put('gio_hang.voucher.'.$info['nhom_voucher'], $v->ma_voucher);

        return $this->vouchers($request);
    }

    public function removeVoucher(Request $request, int $id): JsonResponse
    {
        $selected = $request->session()->get('gio_hang.voucher', []);
        $request->session()->put('gio_hang.voucher', array_diff($selected, [$id]));

        return $this->vouchers($request);
    }

    public function add(Request $request): JsonResponse
    {
        $data = $request->validate(['ma_quy_cach' => 'required|integer|min:1', 'so_luong' => 'required|integer|min:1|max:10000']);
        $id = (int) $data['ma_quy_cach'];

        return $this->save($request, $id, $request->session()->get("gio_hang.items.$id", 0) + $data['so_luong']);
    }

    public function update(Request $request, int $maQuyCach): JsonResponse
    {
        abort_unless($request->session()->has("gio_hang.items.$maQuyCach"), 404);

        return $this->save($request, $maQuyCach, $request->validate(['so_luong' => 'required|integer|min:1|max:10000'])['so_luong']);
    }

    private function save(Request $request, int $id, int $qty): JsonResponse
    {
        $items = $request->session()->get('gio_hang.items', []);
        $items[$id] = $qty;
        if (count($items) > 50) {
            throw ValidationException::withMessages(['cart' => 'Giỏ hàng tối đa 50 quy cách.']);
        }
        $variant = $this->variants([$id])->first();
        if (! $variant || $qty > 10000 || $qty > $variant->so_luong_ton) {
            throw ValidationException::withMessages(['so_luong' => 'Sản phẩm không còn bán hoặc số lượng vượt mức cho phép.']);
        }
        $request->session()->put('gio_hang.items', $items);

        return $this->index($request);
    }

    public function remove(Request $request, int $maQuyCach): JsonResponse
    {
        $request->session()->forget("gio_hang.items.$maQuyCach");
        if (! $request->session()->get('gio_hang.items')) {
            $request->session()->forget('gio_hang.voucher');
        }

        return $this->index($request);
    }

    public function clear(Request $request): JsonResponse
    {
        $request->session()->forget('gio_hang');

        return $this->index($request);
    }

    public function receiver(Request $request, VietnamAddress $address): JsonResponse
    {
        $data = $request->validate([
            'ten_nguoi_nhan' => 'required|string|min:2|max:80',
            'so_dien_thoai_nhan' => ['required', 'string', 'regex:/^0[0-9]{9}$/'],
            'ma_tinh' => 'required|integer|min:1|max:99', 'ma_xa' => 'required|integer|min:1|max:99999',
            'dia_chi_chi_tiet' => 'required|string|max:200', 'ghi_chu' => 'nullable|string|max:2000',
        ]);
        $data['dia_chi_giao'] = $address->format($data['ma_tinh'], $data['ma_xa'], $data['dia_chi_chi_tiet']);
        validator($data, ['dia_chi_giao' => 'required|string|min:10|max:255'])->validate();
        $request->session()->put('gio_hang.receiver', $data);

        return $this->index($request);
    }
}
