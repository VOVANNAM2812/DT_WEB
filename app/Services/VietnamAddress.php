<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;

class VietnamAddress
{
    public function provinces(): array
    {
        return $this->load(null);
    }

    public function wards(int $province): array
    {
        if (! isset($this->provinces()[$province])) {
            throw ValidationException::withMessages(['ma_tinh' => 'Tỉnh/thành phố không hợp lệ.']);
        }

        return $this->load($province);
    }

    public function format(int $province, int $ward, string $street): string
    {
        $row = $this->wards($province)[$ward] ?? null;
        if (! $row) {
            throw ValidationException::withMessages(['ma_xa' => 'Phường/xã không thuộc tỉnh đã chọn.']);
        }

        return implode(', ', [$street, $row['name'], $this->provinces()[$province]['name']]);
    }

    private function load(?int $province): array
    {
        $key = 'address:v2:'.($province ?? 'all');

        return Cache::remember($key, now()->addDays(7), function () use ($key, $province) {
            $url = 'https://provinces.open-api.vn/api/v2/p/'.($province ? "$province?depth=2" : '');
            try {
                $response = Http::acceptJson()->connectTimeout(3)->timeout(6)->get($url);
                $rows = $province ? $response->json('wards') : $response->json();
                if ($response->ok() && is_array($rows) && array_is_list($rows) && $rows) {
                    $result = [];
                    foreach ($rows as $row) {
                        $code = $row['code'] ?? null;
                        if (! is_int($code) || $code < 1 || isset($result[$code]) || ! is_string($row['name'] ?? null)
                            || trim($row['name']) === '' || ($province && ($row['province_code'] ?? null) !== $province)) {
                            break;
                        }
                        $result[$code] = ['code' => $code, 'name' => $row['name']];
                    }
                    if (count($result) === count($rows)) {
                        Cache::put("$key:backup", $result, now()->addDays(30));

                        return $result;
                    }
                }
            } catch (ConnectionException) {
                // Use the last validated list during upstream outages.
            }

            return Cache::get("$key:backup") ?? abort(503, 'Tạm thời không tải được địa chỉ. Vui lòng thử lại.');
        });
    }
}
