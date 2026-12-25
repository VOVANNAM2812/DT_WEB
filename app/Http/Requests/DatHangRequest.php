<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DatHangRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'ten_nguoi_nhan' => 'required|string|min:2|max:80',
            'so_dien_thoai_nhan' => ['required', 'string', 'regex:/^0[0-9]{9}$/'],
            'dia_chi_giao' => 'required|string|min:10|max:255',
            'ghi_chu' => 'nullable|string|max:2000',
            'voucher_ids' => 'sometimes|array|list|max:2',
            'voucher_ids.*' => 'integer|min:1|distinct',
            'cart' => 'required|array|list|min:1|max:50',
            'cart.*.ma_quy_cach' => 'required|integer|min:1|distinct',
            'cart.*.so_luong' => 'required|integer|min:1|max:10000',
        ];
    }
}
