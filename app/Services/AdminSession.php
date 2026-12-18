<?php

namespace App\Services;

use App\Models\QuanTriVien;
use Illuminate\Http\Request;

class AdminSession
{
    private static function fingerprint(QuanTriVien $admin): string
    {
        return hash_hmac('sha256', $admin->getAuthPassword(), config('app.key'));
    }

    public static function start(Request $request, QuanTriVien $admin): void
    {
        $request->session()->forget(['store.guest_order_ids', 'store.guest_orders']);
        $request->session()->regenerate(true);
        $request->session()->put('store.admin_id', $admin->getKey());
        $request->session()->put('store.admin_stamp', self::fingerprint($admin));
    }

    public static function current(Request $request): ?QuanTriVien
    {
        $id = $request->session()->get('store.admin_id');
        if ($id === null) {
            return null;
        }
        $admin = QuanTriVien::find($id);
        if (! $admin?->dang_hoat_dong || ! hash_equals(self::fingerprint($admin), (string) $request->session()->get('store.admin_stamp'))) {
            self::end($request);

            return null;
        }

        return $admin;
    }

    public static function end(Request $request): void
    {
        $request->session()->forget(['store.admin_id', 'store.admin_stamp', 'store.stock_receipts', 'store.guest_order_ids', 'store.guest_orders']);
        $request->session()->regenerate(true);
    }
}
