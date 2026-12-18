<?php

namespace App\Services;

use App\Models\QuanTriVien;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class AdminPassword
{
    public static function replace(QuanTriVien $admin, array $input): void
    {
        $data = Validator::make($input, [
            'password' => ['bail', 'required', 'string', 'min:8', 'confirmed', function ($attribute, $value, $fail) {
                if (strlen($value) > 72) {
                    $fail('Mật khẩu không được vượt quá 72 byte.');
                }
            }],
        ], [
            'password.min' => 'Mật khẩu cần ít nhất 8 ký tự.',
            'password.confirmed' => 'Mật khẩu xác nhận không khớp.',
        ])->validate();

        if (Hash::check($data['password'], $admin->getAuthPassword())) {
            throw ValidationException::withMessages(['password' => 'Hãy chọn mật khẩu khác mật khẩu hiện tại.']);
        }

        // Reject a concurrent password change or account lock.
        $updated = QuanTriVien::whereKey($admin->getKey())
            ->where('dang_hoat_dong', $admin->dang_hoat_dong)
            ->where('mat_khau_bam', $admin->getAuthPassword())
            ->update(['mat_khau_bam' => Hash::make($data['password'])]);
        if (! $updated) {
            throw ValidationException::withMessages(['password' => 'Tài khoản vừa thay đổi. Vui lòng thử lại.']);
        }
    }
}
