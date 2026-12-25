<?php

namespace App\Http\Controllers;

use App\Models\QuyCach;
use App\Models\SanPhamNoiBat;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SanPhamNoiBatController extends Controller
{
    private const SETTINGS = [
        'thu_tu' => ['integer', 'between:0,4294967295'],
        'hien_thi' => ['boolean'],
    ];

    public function index(): JsonResponse
    {
        return response()->json(SanPhamNoiBat::ordered()->with('quyCach')->get());
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'ma_quy_cach' => ['required', 'integer', 'min:1'],
            ...self::SETTINGS,
        ]);

        $item = DB::transaction(function () use ($data) {
            // Serialize concurrent requests to feature the same SKU.
            $variant = QuyCach::lockForUpdate()->find($data['ma_quy_cach']);
            if (! $variant) {
                throw ValidationException::withMessages(['ma_quy_cach' => 'Quy cách không tồn tại.']);
            }
            if (SanPhamNoiBat::where('ma_quy_cach', $variant->getKey())->exists()) {
                throw ValidationException::withMessages(['ma_quy_cach' => 'Quy cách đã có trong danh sách nổi bật.']);
            }

            return SanPhamNoiBat::create($data)->refresh();
        });

        return response()->json($item, 201);
    }

    public function update(Request $request, SanPhamNoiBat $noiBat): JsonResponse
    {
        $data = $request->validate([
            'ma_quy_cach' => ['missing'],
            'thu_tu' => ['required_without:hien_thi', ...self::SETTINGS['thu_tu']],
            'hien_thi' => ['required_without:thu_tu', ...self::SETTINGS['hien_thi']],
        ]);
        $noiBat->update($data);

        return response()->json($noiBat->refresh());
    }

    public function move(Request $request, SanPhamNoiBat $noiBat): JsonResponse
    {
        $input = $request->validate([
            'huong' => 'required|in:len,xuong',
            'ma_lien_ke' => 'required|integer|min:1',
        ]);

        return DB::transaction(function () use ($noiBat, $input) {
            $rows = SanPhamNoiBat::ordered()->lockForUpdate()->get();
            $index = $rows->search(fn ($row) => $row->is($noiBat));
            $next = $index + ($input['huong'] === 'len' ? -1 : 1);
            abort_if($index === false || $rows->get($next)?->getKey() !== (int) $input['ma_lien_ke'],
                409, 'Thứ tự đã thay đổi. Vui lòng tải lại danh sách.');

            $ordered = $rows->all();
            [$ordered[$index], $ordered[$next]] = [$ordered[$next], $ordered[$index]];
            // Preserve custom priorities unless duplicate values prevent a clean swap.
            $priorities = $rows->pluck('thu_tu');
            $ties = $priorities->duplicates()->isNotEmpty();
            foreach ($ordered as $position => $item) {
                $priority = $ties ? $position + 1 : $priorities[$position];
                if ($item->thu_tu !== $priority) {
                    $item->update(['thu_tu' => $priority]);
                }
            }

            return response()->json($ordered[$next]);
        }, 3);
    }

    public function destroy(SanPhamNoiBat $noiBat): Response
    {
        $noiBat->delete();

        return response()->noContent();
    }
}
