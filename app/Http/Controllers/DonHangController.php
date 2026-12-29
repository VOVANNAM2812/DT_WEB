<?php

namespace App\Http\Controllers;

use App\Enums\TrangThaiDonHang;
use App\Http\Requests\CapNhatTrangThaiRequest;
use App\Http\Requests\DatHangRequest;
use App\Http\Requests\TraCuuDonHangRequest;
use App\Models\DonHang;
use App\Services\StoreOrders;
use App\Services\ThongKeDonHangService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class DonHangController extends Controller
{
    public function __construct(private StoreOrders $orders) {}

    public function store(DatHangRequest $request): JsonResponse
    {
        return $this->respond(['order' => $this->orders->checkout($request)->thongTin()]);
    }

    public function lookup(TraCuuDonHangRequest $request): JsonResponse
    {
        return $this->respond(['order' => $this->orders->lookup($request)->thongTin()]);
    }

    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            ...$this->dateRules($request),
            'tu_khoa' => 'nullable|string|max:150',
            'trang_thai' => ['nullable', Rule::enum(TrangThaiDonHang::class)],
            'per_page' => 'integer|min:1|max:100', 'page' => 'integer|min:1',
        ]);
        $query = DonHang::trongKhoang($filters)->with(['chiTiet', 'vouchers']);
        if (isset($filters['trang_thai'])) {
            $query->where('trang_thai', $filters['trang_thai']);
        }
        if (isset($filters['tu_khoa'])) {
            $term = '%'.addcslashes($filters['tu_khoa'], '\\%_').'%';
            $query->where(fn ($q) => $q->where('ma_tra_cuu', 'like', strtoupper($term))
                ->orWhere('so_dien_thoai_nhan', 'like', $term)->orWhere('ten_nguoi_nhan', 'like', $term));
        }
        $orders = $query->orderByDesc('ngay_dat')->orderByDesc('ma_don_hang')
            ->paginate($filters['per_page'] ?? 20)->withQueryString()->through(fn ($order) => $order->thongTin());

        return $this->respond(['orders' => $orders]);
    }

    public function show(int $id): JsonResponse
    {
        return $this->respond(['order' => DonHang::findOrFail($id)->thongTin()]);
    }

    public function update(CapNhatTrangThaiRequest $request, int $id): JsonResponse
    {
        $this->orders->transition($id, $request->validated('status'), $request->validated('reason'), $request->boolean('da_nhan_du_hang_con_ban_duoc'));

        return $this->show($id);
    }

    public function statistics(Request $request, ThongKeDonHangService $service): JsonResponse
    {
        return $this->respond(['data' => $service->tongHop($request->validate($this->dateRules($request)))]);
    }

    private function dateRules(Request $request): array
    {
        return ['tu_ngay' => 'nullable|date_format:Y-m-d',
            'den_ngay' => ['nullable', 'date_format:Y-m-d', Rule::when($request->filled('tu_ngay'), 'after_or_equal:tu_ngay')]];
    }

    private function respond(array $data): JsonResponse
    {
        return response()->json(['ok' => true, ...$data])->header('Cache-Control', 'no-store');
    }
}
