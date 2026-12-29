<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class Vouchers
{
    public static function shipping(int $subtotal): int
    {
        return ! $subtotal || $subtotal >= config('store.freeShippingThreshold') ? 0 : config('store.defaultShippingFee');
    }

    public static function evaluate(object $v, int $subtotal): array
    {
        $today = now('Asia/Ho_Chi_Minh')->toDateString();
        $shipping = $v->loai_giam === 'van_chuyen';
        $base = $shipping ? self::shipping($subtotal) : $subtotal;
        $amount = $v->loai_giam === 'phan_tram' ? intdiv($subtotal * $v->gia_tri_giam, 100) : $v->gia_tri_giam;
        $amount = min($amount, $base, $v->giam_toi_da ?? PHP_INT_MAX);
        $reason = match (true) {
            ! $v->hien_thi => 'Voucher đã tắt.',
            $today < $v->ngay_bat_dau => 'Chưa đến ngày áp dụng.',
            $today > $v->ngay_ket_thuc => 'Voucher đã hết hạn.',
            $v->gioi_han_su_dung !== null && $v->da_su_dung >= $v->gioi_han_su_dung => 'Đã hết lượt sử dụng.',
            ! $subtotal => 'Giỏ hàng trống hoặc không hợp lệ.',
            $subtotal < $v->don_toi_thieu => 'Chưa đạt giá trị đơn tối thiểu.',
            $shipping && ! $base => 'Đơn đã miễn phí giao hàng.',
            ! $amount => 'Số tiền giảm bằng 0.',
            default => null,
        };

        return ['nhom_voucher' => $shipping ? 'van_chuyen' : 'tien_hang', 'so_tien_giam' => $reason ? 0 : $amount, 'ly_do' => $reason];
    }

    public static function preview(int $subtotal, array $selected): array
    {
        $available = $best = $discounts = [];
        foreach (DB::table('voucher')->where('hien_thi', 1)->orderBy('ma_voucher')->get() as $v) {
            $info = self::evaluate($v, $subtotal);
            $group = $info['nhom_voucher'];
            $chosen = ($selected[$group] ?? null) === $v->ma_voucher;
            $available[] = [...(array) $v, ...$info, 'da_chon' => $chosen];
            if ($info['ly_do']) {
                continue;
            }
            if ($chosen) {
                $discounts[$group] = $info['so_tien_giam'];
            }
            if ($info['so_tien_giam'] > ($best[$group]['so_tien_giam'] ?? 0)) {
                $best[$group] = ['ma_voucher' => $v->ma_voucher, 'so_tien_giam' => $info['so_tien_giam']];
            }
        }
        $fee = self::shipping($subtotal);
        $valid = $subtotal && count($selected) === count($discounts);

        return ['voucher' => $available, 'de_xuat' => $best, 'voucher_ids' => array_values($selected),
            'tam_tinh' => $subtotal, 'phi_giao_hang' => $fee, 'giam_tien_hang' => $discounts['tien_hang'] ?? 0,
            'giam_van_chuyen' => $discounts['van_chuyen'] ?? 0, 'hop_le' => $valid,
            'tong_tien' => $valid ? $subtotal + $fee - array_sum($discounts) : null];
    }

    // Called inside the order transaction, after SKU prices have been recalculated.
    public static function redeem(int $order, int $subtotal, array $ids): void
    {
        if (! $ids) {
            return;
        }
        $rows = DB::table('voucher')->whereIn('ma_voucher', $ids)->orderBy('ma_voucher')->lockForUpdate()->get();
        if ($rows->count() !== count($ids)) {
            throw ValidationException::withMessages(['voucher_ids' => 'Voucher không tồn tại hoặc bị trùng.']);
        }
        $groups = [];
        foreach ($rows as $v) {
            $info = self::evaluate($v, $subtotal);
            $group = $info['nhom_voucher'];
            if ($info['ly_do'] || isset($groups[$group])) {
                throw ValidationException::withMessages(['voucher_ids' => $info['ly_do'] ?? 'Chỉ được chọn một voucher mỗi nhóm.']);
            }
            $groups[$group] = true;
            DB::table('don_hang_voucher')->insert(['ma_don_hang' => $order, 'ma_voucher' => $v->ma_voucher,
                'ma_ap_dung_luc_dat' => $v->ma_ap_dung, 'nhom_voucher' => $group, 'so_tien_giam' => $info['so_tien_giam']]);
            DB::table('voucher')->where('ma_voucher', $v->ma_voucher)->increment('da_su_dung');
        }
    }

    public static function release(int $order): void
    {
        $ids = DB::table('don_hang_voucher')->where('ma_don_hang', $order)->pluck('ma_voucher');
        DB::table('voucher')->whereIn('ma_voucher', $ids)->decrement('da_su_dung');
    }
}
