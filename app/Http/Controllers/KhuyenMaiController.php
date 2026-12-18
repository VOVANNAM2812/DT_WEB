<?php

namespace App\Http\Controllers;

use App\Models\KhuyenMai;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class KhuyenMaiController extends Controller
{
    public function index(): JsonResponse
    {
        return response()->json(KhuyenMai::with('quyCachs:ma_quy_cach,ma_san_pham,sku,ten_quy_cach')->latest('ma_khuyen_mai')->paginate(20));
    }

    public function save(Request $request, ?KhuyenMai $khuyenMai = null): JsonResponse
    {
        $data = $request->validate([
            'ten_khuyen_mai' => ['required', 'string', 'max:255'],
            'phan_tram_giam' => ['required', 'integer', 'between:1,99'],
            'ngay_bat_dau' => ['required', 'date_format:Y-m-d'],
            'ngay_ket_thuc' => ['required', 'date_format:Y-m-d', 'after_or_equal:ngay_bat_dau'],
            'san_pham' => ['missing'],
            'quy_cach' => ['sometimes', 'array'],
            'quy_cach.*' => ['required', 'integer', 'distinct', 'exists:quy_cach,ma_quy_cach'],
        ]);

        $existing = $khuyenMai !== null;
        $promotion = DB::transaction(function () use ($khuyenMai, $data) {
            $promotion = $khuyenMai === null ? new KhuyenMai :
                KhuyenMai::whereKey($khuyenMai->getKey())->lockForUpdate()->firstOrFail();
            $promotion->fill(Arr::except($data, 'quy_cach'))->save();
            if (array_key_exists('quy_cach', $data)) {
                // A precise SKU selection supersedes any legacy all-product selection.
                DB::table('san_pham_khuyen_mai')->where('ma_khuyen_mai', $promotion->getKey())->delete();
                $promotion->quyCachs()->sync($data['quy_cach']);
            }

            return $promotion->load('quyCachs:ma_quy_cach,ma_san_pham,sku,ten_quy_cach');
        });

        return response()->json($promotion, $existing ? 200 : 201);
    }
}
