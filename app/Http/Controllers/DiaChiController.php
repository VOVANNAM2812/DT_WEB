<?php

namespace App\Http\Controllers;

use App\Services\VietnamAddress;

class DiaChiController
{
    public function index(VietnamAddress $address): array
    {
        return ['data' => array_values($address->provinces())];
    }

    public function wards(VietnamAddress $address, int $maTinh): array
    {
        return ['data' => array_values($address->wards($maTinh))];
    }
}
