<?php

namespace App\Http\Controllers;

use App\Services\AdminPassword;
use App\Services\AdminSession;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class AdminSessionController extends Controller
{
    public function store(Request $request): Response
    {
        $credentials = $request->validate([
            'ten_dang_nhap' => ['required', 'string', 'max:100'],
            'password' => ['required', 'string', 'max:72'],
        ]);

        $guard = Auth::guard('admin');
        if (! $guard->once($credentials + ['dang_hoat_dong' => true])) {
            throw ValidationException::withMessages(['ten_dang_nhap' => 'Thông tin đăng nhập không hợp lệ.']);
        }
        AdminSession::start($request, $guard->user());

        return $request->expectsJson()
            ? response()->json(['ten_dang_nhap' => $guard->user()->ten_dang_nhap])
            : redirect()->intended('/');
    }

    public function changePassword(Request $request): Response
    {
        $admin = Auth::guard('admin')->user();
        $key = 'admin-password:'.$admin->getKey();
        abort_if(RateLimiter::tooManyAttempts($key, 5), 429, 'Vui lòng thử lại sau một phút.');
        RateLimiter::hit($key, 60);
        $request->validate(['current_password' => ['required', 'string', 'max:200']]);
        if (! Hash::check($request->input('current_password'), $admin->getAuthPassword())) {
            throw ValidationException::withMessages(['current_password' => 'Mật khẩu hiện tại không đúng.']);
        }
        AdminPassword::replace($admin, $request->only('password', 'password_confirmation'));
        RateLimiter::clear($key);
        AdminSession::end($request);

        return $request->expectsJson() ? response()->noContent()
            : redirect()->route('admin.login')->with('status', 'Đã đổi mật khẩu. Hãy đăng nhập lại.');
    }

    public function destroy(Request $request): Response
    {
        AdminSession::end($request);

        return $request->expectsJson() ? response()->noContent() : redirect()->route('admin.login');
    }
}
