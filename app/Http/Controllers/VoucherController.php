<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class VoucherController
{
    public function index(): JsonResponse
    {
        return response()->json(DB::table('voucher')->orderByDesc('ma_voucher')->paginate(30));
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $id = DB::table('voucher')->insertGetId($data, 'ma_voucher');

        return response()->json(DB::table('voucher')->where('ma_voucher', $id)->first(), 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        return DB::transaction(function () use ($request, $id) {
            $row = DB::table('voucher')->where('ma_voucher', $id)->lockForUpdate()->first();
            abort_unless($row, 404);
            $data = $this->validated($request, $row);
            DB::table('voucher')->where('ma_voucher', $id)->update($data);

            return response()->json(DB::table('voucher')->where('ma_voucher', $id)->first());
        });
    }

    public function toggle(Request $request, int $id): JsonResponse
    {
        $request->validate(['hien_thi' => 'required|boolean']);
        $request->replace($request->only('hien_thi'));

        return $this->update($request, $id);
    }

    private function validated(Request $request, ?object $row = null): array
    {
        $input = array_replace((array) $row, $request->all());
        $unique = Rule::unique('voucher', 'ma_ap_dung');
        if ($row) {
            $unique->ignore($row->ma_voucher, 'ma_voucher');
        }
        $max = ($input['loai_giam'] ?? null) === 'phan_tram' ? 100 : 1000000000;
        $min = max(1, $row->da_su_dung ?? 0);
        $data = validator($input, [
            'ma_ap_dung' => ['required', 'string', 'regex:/^[A-Za-z0-9_-]{1,32}$/D', $unique],
            'ten_voucher' => 'required|string|max:150',
            'loai_giam' => 'required|in:phan_tram,so_tien,van_chuyen',
            'gia_tri_giam' => "required|integer|min:1|max:$max",
            'giam_toi_da' => 'nullable|integer|min:1|max:1000000000',
            'don_toi_thieu' => 'sometimes|integer|min:0|max:1000000000',
            'gioi_han_su_dung' => "nullable|integer|min:$min|max:4294967295",
            'ngay_bat_dau' => 'required|date_format:Y-m-d',
            'ngay_ket_thuc' => 'required|date_format:Y-m-d|after_or_equal:ngay_bat_dau',
            'hien_thi' => 'sometimes|boolean',
        ])->validate();
        $data['ma_ap_dung'] = strtoupper($data['ma_ap_dung']);

        return $data;
    }
}
