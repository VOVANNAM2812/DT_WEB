<?php

namespace App\Http\Controllers;

use App\Models\QuyCach;
use App\Models\SanPham;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class QuyCachController extends Controller
{
    private const STOCK_RULES = ['required', 'integer', 'between:0,4294967295'];

    public function store(Request $request, SanPham $sanPham): JsonResponse
    {
        return response()->json($sanPham->quyCachs()->create($this->validated($request, $sanPham->getKey())), 201);
    }

    public function update(Request $request, QuyCach $quyCach): JsonResponse
    {
        $quyCach->update($this->validated($request, (int) $quyCach->ma_san_pham, $quyCach));

        return response()->json($quyCach->refresh());
    }

    public function updateStock(Request $request, QuyCach $quyCach): JsonResponse
    {
        $data = $request->validate([
            'so_luong_ton_hien_tai' => self::STOCK_RULES,
            'so_luong_ton' => self::STOCK_RULES,
        ]);

        $variant = DB::transaction(function () use ($quyCach, $data) {
            $variant = QuyCach::query()->lockForUpdate()->findOrFail($quyCach->getKey());
            abort_if(
                $variant->so_luong_ton !== (int) $data['so_luong_ton_hien_tai'],
                409,
                'Tồn kho đã thay đổi. Tải lại số lượng hiện tại trước khi điều chỉnh.'
            );
            $variant->update(['so_luong_ton' => $data['so_luong_ton']]);

            return $variant;
        }, 3);

        return response()->json($variant);
    }

    private function validated(Request $request, int $product, ?QuyCach $variant = null): array
    {
        if (is_string($request->input('sku'))) {
            $request->merge(['sku' => Str::upper($request->input('sku'))]);
        }
        $sku = Rule::unique('quy_cach', 'sku');
        $name = Rule::unique('quy_cach', 'ten_quy_cach')->where('ma_san_pham', $product);
        if ($variant) {
            $sku->ignore($variant);
            $name->ignore($variant);
        }

        return $request->validate([
            'sku' => ['required', 'string', 'max:32', 'regex:/\A[A-Z0-9][A-Z0-9._-]*\z/', $sku],
            'ten_quy_cach' => ['required', 'string', 'max:150', $name],
            'thu_tu' => ['sometimes', 'integer', 'between:0,4294967295'],
            'gia_ban' => ['required', 'integer', 'between:1,1000000000000'],
            ...($variant === null ? ['so_luong_ton' => self::STOCK_RULES] : []),
            'hien_thi' => ['sometimes', 'boolean'],
        ]);
    }
}
