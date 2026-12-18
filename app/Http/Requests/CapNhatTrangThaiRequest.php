<?php

namespace App\Http\Requests;

use App\Enums\TrangThaiDonHang;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CapNhatTrangThaiRequest extends FormRequest
{
    public function rules(): array
    {
        return [
            'status' => ['required', Rule::enum(TrangThaiDonHang::class)],
            'reason' => 'nullable|string|max:2000',
            'da_nhan_du_hang_con_ban_duoc' => 'accepted_if:status,da_hoan_hang',
        ];
    }

    public function messages(): array
    {
        return ['da_nhan_du_hang_con_ban_duoc.accepted_if' => 'Cần xác nhận đã nhận đủ hàng còn bán được trước khi hoàn kho.'];
    }
}
