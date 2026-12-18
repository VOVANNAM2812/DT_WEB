<?php

namespace App\Http\Controllers;

use App\Models\DanhMuc;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DanhMucController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(DanhMuc::orderBy('ten_danh_muc')->get());
    }

    public function save(Request $request, ?DanhMuc $danhMuc = null): JsonResponse
    {
        $unique = Rule::unique('danh_muc', 'ten_danh_muc');
        if ($danhMuc !== null) {
            $unique->ignore($danhMuc);
        }

        $data = $request->validate([
            'ten_danh_muc' => ['required', 'string', 'max:150', $unique],
            'mo_ta' => ['nullable', 'string', 'max:10000'],
        ]);

        if ($danhMuc !== null) {
            $danhMuc->update($data);

            return response()->json($danhMuc);
        }

        return response()->json(DanhMuc::create($data), 201);
    }
}
