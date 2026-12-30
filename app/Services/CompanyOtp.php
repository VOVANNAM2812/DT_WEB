<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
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

    public static function resolveBaseUrl(?string $configured): string
    {
        $url = rtrim(trim((string) $configured), '/');
        if (! str_starts_with($url, 'https://')) {
            return '';
        }

        $path = (string) parse_url($url, PHP_URL_PATH);

        return ($path === '' || $path === '/') ? $url.'/sign-in' : $url;
    }

    private function post(string $path, array $payload, string $field): void
    {
        $url = self::resolveBaseUrl(config('services.otp.url'));
        $unavailable = 'Dịch vụ OTP chưa sẵn sàng. Vui lòng thử lại sau.';
        abort_if($url === '', 503, $unavailable);

        $endpoint = $url.$path;
        $action = $path === '' ? 'verify' : 'send';
        $maskedPhone = isset($payload['numberPhone']) ? '***'.substr((string) $payload['numberPhone'], -4) : null;

        try {
            $response = Http::acceptJson()->withoutRedirecting()->connectTimeout(5)->timeout(12)
                ->post($endpoint, $payload);
        } catch (ConnectionException) {
            Log::warning('OTP provider connection failed', [
                'action' => $action,
                'phone' => $maskedPhone,
            ]);
            abort(503, $unavailable);
        }

        $body = $response->json();

        if ($response->status() === 429) {
            $jsonMsg = is_array($body) ? ($body['message'] ?? $body['error'] ?? null) : null;
            $rawBody = trim($response->body());
            $plainText = (! str_contains($rawBody, '<') && mb_strlen($rawBody) <= 200) ? $rawBody : '';
            $retryMessage = is_string($jsonMsg) && trim($jsonMsg) !== '' ? trim($jsonMsg) : $plainText;
            abort(429, $retryMessage !== '' ? $retryMessage : 'Vui lòng đợi trước khi thử lại.');
        }

        $fieldName = (string) config("services.otp.$field", 'success');
        $hasSuccessField = is_array($body) && $fieldName !== '' && array_key_exists($fieldName, $body);
        $rawSuccess = $hasSuccessField ? $body[$fieldName] : null;
        $parsedSuccess = $hasSuccessField
            ? (is_bool($rawSuccess) ? $rawSuccess : filter_var($rawSuccess, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE))
            : null;
        $hasErrorField = is_array($body) && ! empty($body['error']);

        if (
            in_array($response->status(), [400, 401, 422], true)
            || (in_array($response->status(), [403, 410], true) && $hasErrorField)
            || ($response->successful() && ($parsedSuccess === false || $hasErrorField))
        ) {
            throw ValidationException::withMessages($path === ''
                ? ['code' => 'Mã không đúng hoặc đã hết hạn.']
                : ['phone' => 'Không thể gửi OTP tới số điện thoại này.']);
        }

        if ($response->successful() && (! $hasSuccessField || $parsedSuccess === true)) {
            return;
        }

        $rawProviderMsg = is_array($body) ? ($body['message'] ?? $body['error'] ?? null) : null;
        $providerMessage = is_string($rawProviderMsg) && trim($rawProviderMsg) !== ''
            ? trim($rawProviderMsg)
            : $unavailable;

        Log::warning('OTP provider returned non-success response', [
            'action' => $action,
            'phone' => $maskedPhone,
            'status' => $response->status(),
            'message' => $providerMessage,
        ]);

        abort(503, $providerMessage);
    }
}
