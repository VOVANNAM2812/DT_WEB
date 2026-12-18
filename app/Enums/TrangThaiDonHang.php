<?php

namespace App\Enums;

enum TrangThaiDonHang: string
{
    case ChoXacNhan = 'cho_xac_nhan';
    case DaXacNhan = 'da_xac_nhan';
    case DangGiao = 'dang_giao';
    case GiaoThatBai = 'giao_that_bai';
    case DaHoanHang = 'da_hoan_hang';
    case HoanTat = 'hoan_tat';
    case DaHuy = 'da_huy';

    public function tiepTheo(): array
    {
        return match ($this) {
            self::ChoXacNhan => [self::DaXacNhan, self::DaHuy],
            self::DaXacNhan => [self::DangGiao, self::DaHuy],
            self::DangGiao => [self::HoanTat, self::GiaoThatBai],
            self::GiaoThatBai => [self::DangGiao, self::DaHoanHang],
            self::DaHoanHang, self::HoanTat, self::DaHuy => [],
        };
    }
}
