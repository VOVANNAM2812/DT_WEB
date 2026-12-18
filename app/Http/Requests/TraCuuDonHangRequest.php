<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class TraCuuDonHangRequest extends FormRequest
{
    public function rules(): array
    {
        return ['code' => 'required|string|max:64', 'phone' => ['required', 'string', 'regex:/^0[0-9]{9}$/']];
    }
}
