<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SanPhamRequest extends FormRequest
{
    public function rules(): array
    {
        $unique = Rule::unique('san_pham', 'slug');
        if ($product = $this->route('sanPham')) {
            $unique->ignore($product);
        }

        return [
            'slug' => ['required', 'string', 'max:255', 'regex:/\A[a-z0-9]+(?:-[a-z0-9]+)*\z/', $unique],
            'ten_san_pham' => ['required', 'string', 'max:255'],
            'ma_danh_muc' => ['required', 'integer', 'exists:danh_muc,ma_danh_muc'],
            'danh_muc_bo_sung' => ['sometimes', 'array', 'max:50'],
            'danh_muc_bo_sung.*' => ['required', 'integer', 'distinct', 'different:ma_danh_muc', 'exists:danh_muc,ma_danh_muc'],
            'thuong_hieu' => ['nullable', 'string', 'max:150'],
            'mo_ta' => ['nullable', 'string', 'max:10000'],
            'thanh_phan' => ['nullable', 'string', 'max:10000'],
            'cach_dung' => ['nullable', 'string', 'max:10000'],
            'khong_duong' => ['nullable', 'boolean'],
            'hien_thi' => ['sometimes', 'boolean'],
        ];
    }
}
