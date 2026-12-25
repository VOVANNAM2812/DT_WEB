<?php

namespace App\Http\Controllers;

use App\Http\Requests\SanPhamRequest;
use App\Models\QuyCach;
use App\Models\SanPham;
use App\Services\VariantPricing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;

class SanPhamController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'tu_khoa' => ['nullable', 'string', 'max:150'],
            'ma_danh_muc' => ['nullable', 'integer', 'exists:danh_muc,ma_danh_muc'],
            'khong_duong' => ['nullable', 'boolean'],
            'gia_tu' => ['nullable', 'integer', 'min:0'],
            'gia_den' => [
                'nullable', 'integer', 'min:0',
                ...($request->filled('gia_tu') ? ['gte:gia_tu'] : []),
            ],
        ]);
        $variants = fn (Builder $items) => $this->publicVariants($items, $filters);
        $query = SanPham::query()->where('hien_thi', true)->whereHas('quyCachs', $variants);
        if (isset($filters['tu_khoa'])) {
            $query->whereRaw('LOCATE(?, ten_san_pham) > 0', [$filters['tu_khoa']]);
        }
        if (isset($filters['ma_danh_muc'])) {
            $category = $filters['ma_danh_muc'];
            $query->where(fn (Builder $items) => $items->where('ma_danh_muc', $category)
                ->orWhereHas('danhMucBoSung', fn (Builder $categories) => $categories->whereKey($category)));
        }
        if (isset($filters['khong_duong'])) {
            $query->where('khong_duong', $filters['khong_duong']);
        }

        $products = $this->withPublicDetails($query, $filters)->orderBy('ma_san_pham')->paginate(20)->withQueryString();
        $products->through($this->priced(...));

        return response()->json($products);
    }

    public function show(SanPham $sanPham): JsonResponse
    {
        abort_unless($sanPham->hien_thi, 404);
        $product = $this->withPublicDetails(SanPham::query())->findOrFail($sanPham->getKey());
        abort_if($product->quyCachs->isEmpty(), 404);

        return response()->json($this->priced($product));
    }

    public function adminIndex(): JsonResponse
    {
        return response()->json(SanPham::with('danhMucBoSung', 'quyCachs.anhs')->orderBy('ma_san_pham')->paginate(20));
    }

    public function store(SanPhamRequest $request): JsonResponse
    {
        return response()->json($this->save(new SanPham, $request->validated()), 201);
    }

    public function update(SanPhamRequest $request, SanPham $sanPham): JsonResponse
    {
        return response()->json($this->save($sanPham, $request->validated()));
    }

    public function hide(SanPham $sanPham): JsonResponse
    {
        $sanPham->update(['hien_thi' => false]);

        return response()->json($sanPham);
    }

    private function save(SanPham $product, array $data): SanPham
    {
        return DB::transaction(function () use ($product, $data) {
            if ($product->exists) {
                $product = SanPham::whereKey($product->getKey())->lockForUpdate()->firstOrFail();
            }
            $product->fill(Arr::except($data, 'danh_muc_bo_sung'))->save();

            if (array_key_exists('danh_muc_bo_sung', $data)) {
                $product->danhMucBoSung()->sync($data['danh_muc_bo_sung']);
            } else {
                $product->danhMucBoSung()->detach($product->ma_danh_muc);
            }

            return $product->refresh()->load('danhMucBoSung', 'quyCachs.anhs');
        });
    }

    private function withPublicDetails(Builder $products, array $filters = []): Builder
    {
        return $products->with([
            'quyCachs' => fn ($items) => $this->publicVariants($items->getQuery(), $filters)
                ->with('anhs')->select('quy_cach.*')->selectSub(VariantPricing::discount(), 'phan_tram_giam'),
            'danhMucBoSung',
        ]);
    }

    private function publicVariants(Builder $items, array $filters): Builder
    {
        $items->where('hien_thi', true);
        foreach (['gia_tu' => '>=', 'gia_den' => '<='] as $filter => $operator) {
            if (isset($filters[$filter])) {
                $items->where(VariantPricing::priceQuery(), $operator, $filters[$filter]);
            }
        }

        return $items;
    }

    private function priced(SanPham $product): array
    {
        return array_replace($product->toArray(), [
            'quy_cachs' => $product->quyCachs->map(function (QuyCach $variant) {
                $discount = (int) $variant->phan_tram_giam;

                return array_replace($variant->toArray(), [
                    'phan_tram_giam' => $discount,
                    'gia_sau_giam' => VariantPricing::price($variant->gia_ban, $discount),
                ]);
            })->all(),
        ]);
    }
}
