<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class CompanyOtp
{
    public function send(string $phone): void
    {
        $this->post('/create-otp', ['numberPhone' => $phone], 'send_field');
    }

    public function verify(string $phone, string $code): void
    {
        $this->post('', ['numberPhone' => $phone, 'otp' => $code], 'verify_field');
    }

    private function post(string $path, array $payload, string $field): void
    {
        $url = rtrim(config('services.otp.url'), '/');
        $unavailable = 'Dịch vụ OTP chưa sẵn sàng. Vui lòng thử lại sau.';
        abort_unless(str_starts_with($url, 'https://'), 503, $unavailable);
        try {
            $response = Http::acceptJson()->withoutRedirecting()->connectTimeout(3)->timeout(8)
                ->post($url.$path, $payload);
        } catch (ConnectionException) {
            abort(503, $unavailable);
        }

        abort_if($response->status() === 429, 429, 'Vui lòng đợi trước khi thử lại.');
        $success = $response->json(config("services.otp.$field"));
        if (in_array($response->status(), [400, 422], true) || ($response->successful() && $success === false)) {
            throw ValidationException::withMessages($path === ''
                ? ['code' => 'Mã không đúng hoặc đã hết hạn.']
                : ['phone' => 'Không thể gửi OTP tới số điện thoại này.']);
        }
        abort_unless($response->successful() && $success === true, 503, $unavailable);
    }
}
