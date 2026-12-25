<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class HoSoController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json($request->user('customer'));
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ho_ten' => ['sometimes', 'required', 'string', 'max:150'],
            'email' => ['sometimes', 'nullable', 'email', 'max:254'],
            'dia_chi' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'so_dien_thoai' => ['prohibited'],
        ]);

        $customer = $request->user('customer');
        $customer->update($data);

        return response()->json($customer);
    }

    public function logout(Request $request): Response
    {
        $request->session()->forget(['gio_hang', 'store.customer_id', 'store.otp_token', 'store.guest_order_ids', 'store.guest_orders']);
        $request->session()->regenerate(true);

        return response()->noContent();
    }
}
