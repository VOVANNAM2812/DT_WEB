<?php

namespace Tests\Feature;

use App\Services\CompanyOtp;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\TestCase;

class CompanyOtpTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
        config([
            'services.otp.url' => 'https://otp.invalid/sign-in',
            'services.otp.send_field' => 'success',
            'services.otp.verify_field' => 'success',
        ]);
    }

    public function test_accepts_2xx_response_without_success_field(): void
    {
        Http::fake([
            'https://otp.invalid/sign-in/create-otp' => Http::response(['message' => 'OTP sent'], 201),
            'https://otp.invalid/sign-in' => Http::response(['token' => 'ok'], 200),
        ]);

        $otp = app(CompanyOtp::class);
        $otp->send('0908111222');
        $otp->verify('0908111222', '123456');

        Http::assertSentCount(2);
    }

    public function test_rejects_401_invalid_otp_as_validation_error(): void
    {
        Http::fake([
            'https://otp.invalid/sign-in' => Http::response(['error' => 'Invalid OTP'], 401),
        ]);

        $this->expectException(ValidationException::class);
        app(CompanyOtp::class)->verify('0908111222', '000000');
    }

    public function test_rejects_explicit_success_false_as_validation_error(): void
    {
        Http::fake([
            'https://otp.invalid/sign-in' => Http::response(['success' => false], 200),
        ]);

        $this->expectException(ValidationException::class);
        app(CompanyOtp::class)->verify('0908111222', '000000');
    }

    public function test_forwards_503_provider_message_and_429_rate_limit(): void
    {
        Http::fake([
            'https://otp.invalid/sign-in/create-otp' => Http::sequence()
                ->push(['message' => 'Chưa gửi được OTP qua Zalo. Vui lòng thử lại sau.'], 503)
                ->push('vui lòng đợi 10 phút rồi thử lại...', 429),
        ]);

        try {
            app(CompanyOtp::class)->send('0908111222');
            $this->fail('Expected 503 HttpException');
        } catch (HttpException $e) {
            $this->assertSame(503, $e->getStatusCode());
            $this->assertSame('Chưa gửi được OTP qua Zalo. Vui lòng thử lại sau.', $e->getMessage());
        }

        try {
            app(CompanyOtp::class)->send('0908111222');
            $this->fail('Expected 429 HttpException');
        } catch (HttpException $e) {
            $this->assertSame(429, $e->getStatusCode());
            $this->assertSame('vui lòng đợi 10 phút rồi thử lại...', $e->getMessage());
        }
    }

    public function test_normalizes_root_otp_url_without_sign_in_path(): void
    {
        config(['services.otp.url' => 'https://otp.invalid']);
        Http::fake([
            'https://otp.invalid/sign-in/create-otp' => Http::response(['success' => 1], 200),
            'https://otp.invalid/sign-in' => Http::response(['success' => 'true'], 200),
        ]);

        $otp = app(CompanyOtp::class);
        $otp->send('0908111222');
        $otp->verify('0908111222', '123456');

        Http::assertSentCount(2);
    }

    public function test_requires_otp_url_from_env_without_hardcoded_fallback(): void
    {
        config(['services.otp.url' => '']);
        Http::fake();

        try {
            app(CompanyOtp::class)->send('0908111222');
            $this->fail('Expected 503 HttpException');
        } catch (HttpException $e) {
            $this->assertSame(503, $e->getStatusCode());
        }

        Http::assertNothingSent();
    }

    public function test_sanitizes_html_error_page_on_429(): void
    {
        Http::fake([
            'https://otp.invalid/sign-in/create-otp' => Http::response('<!DOCTYPE html><html><body>Too Many Requests</body></html>', 429),
        ]);

        try {
            app(CompanyOtp::class)->send('0908111222');
            $this->fail('Expected 429 HttpException');
        } catch (HttpException $e) {
            $this->assertSame(429, $e->getStatusCode());
            $this->assertSame('Vui lòng đợi trước khi thử lại.', $e->getMessage());
        }
    }
}
