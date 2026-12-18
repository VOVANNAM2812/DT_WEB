<?php

namespace App\Http\Controllers;

use App\Models\QuanTriVien;
use App\Services\AdminSession;
use App\Services\CompanyOtp;
use App\Services\StoreCatalog;
use App\Services\StoreOrders;
use App\Services\StoreSnapshot;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class StoreController extends Controller
{
    public function __construct(private StoreSnapshot $snapshot, private StoreOrders $orders, private StoreCatalog $catalog, private CompanyOtp $otp) {}

    public function index(Request $r): JsonResponse
    {
        return response()->json($this->snapshot->data($r))->header('Cache-Control', 'no-store');
    }

    public function action(Request $r): JsonResponse
    {
        $r->validate(['action' => 'required|string', 'payload' => 'present|array']);
        $action = $r->string('action')->toString();
        $r->replace($r->input('payload'));
        if (! in_array($action, ['admin_login', 'otp_request', 'otp_verify', 'logout_admin', 'logout_customer', 'checkout', 'lookup', 'profile', 'review'], true)) {
            abort_unless($this->snapshot->admin($r), 401, 'Vui lòng đăng nhập quản trị.');
        }
        if (in_array($action, ['profile', 'review'], true)) {
            abort_unless($this->snapshot->customer($r), 401, 'Vui lòng đăng nhập khách hàng.');
        }

        try {
            $result = match ($action) {
                'admin_login' => $this->login($r),
                'logout_admin' => $this->logout($r, 'admin_id'),
                'logout_customer' => $this->logout($r, 'customer_id'),
                'otp_request' => $this->requestOtp($r),
                'otp_verify' => $this->verifyOtp($r),
                'checkout' => $this->checkout($r),
                'lookup' => $this->lookup($r),
                'profile' => $this->profile($r),
                'review' => $this->review($r),
                'category_save' => $this->catalog->category($r),
                'category_delete' => $this->remove('danh_muc', 'ma_danh_muc', $r->integer('id')),
                'product_save' => $this->catalog->product($r),
                'product_delete' => $this->catalog->removeProduct($r->integer('id')),
                'product_toggle' => $this->toggle('san_pham', 'ma_san_pham', 'hien_thi', $r->integer('id')),
                'stock_update' => $this->stock($r),
                'stock_import' => $this->importStock($r),
                'banner_save' => $this->catalog->banner($r),
                'banner_delete' => $this->remove('banner', 'ma_banner', $r->integer('id')),
                'banner_toggle' => $this->toggle('banner', 'ma_banner', 'hien_thi', $r->integer('id')),
                'promotion_save' => $this->catalog->promotion($r),
                'promotion_delete' => $this->removePromotion($r->integer('id')),
                'promotion_toggle' => $this->togglePromotion($r),
                'order_status' => $this->orderStatus($r),
                'admin_add' => $this->addAdmin($r),
                'admin_toggle' => $this->toggleAdmin($r),
                default => abort(404, 'Thao tác không tồn tại.'),
            };
        } catch (QueryException $e) {
            // Keep SQL details and password hashes out of the API response.
            report($e);

            return response()->json(['ok' => false, 'message' => 'Dữ liệu trùng hoặc đang được liên kết. Kiểm tra lại thông tin; bản ghi đã có đơn nên chuyển sang Ẩn.'], 422);
        }

        if (in_array($action, ['admin_login', 'logout_admin', 'otp_verify', 'logout_customer'], true)) {
            $r->session()->forget(['store.guest_order_ids', 'store.guest_orders']);
        }

        return response()->json(['ok' => true, ...$result, ...$this->snapshot->data($r)])->header('Cache-Control', 'no-store');
    }

    private function login(Request $r): array
    {
        $data = $r->validate(['username' => 'required|string|max:100', 'password' => 'required|string|max:200']);
        $key = 'store-login:'.$r->ip();
        abort_if(RateLimiter::tooManyAttempts($key, 10), 429, 'Đăng nhập quá nhiều lần. Vui lòng thử lại sau một phút.');
        $admin = QuanTriVien::where('ten_dang_nhap', $data['username'])->where('dang_hoat_dong', 1)->first();
        if (! $admin || ! Hash::check($data['password'], $admin->mat_khau_bam)) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['username' => 'Tên đăng nhập hoặc mật khẩu không đúng.']);
        }
        RateLimiter::clear($key);
        AdminSession::start($r, $admin);

        return [];
    }

    private function logout(Request $r, string $key): array
    {
        if ($key === 'admin_id') {
            AdminSession::end($r);
        } else {
            $r->session()->forget(['store.'.$key, 'store.otp_token']);
            $r->session()->regenerate(true);
        }

        return [];
    }

    private function requestOtp(Request $r): array
    {
        $phone = $r->validate(['phone' => ['required', 'string', 'regex:/^0[0-9]{9}$/']])['phone'];
        $key = 'otp-phone:'.hash('sha256', $phone);
        $ipKey = 'otp-ip:'.$r->ip();
        abort_if(RateLimiter::tooManyAttempts($key, 1) || RateLimiter::tooManyAttempts($ipKey, 5),
            429, 'Vui lòng đợi 60 giây trước khi gửi lại mã.');
        RateLimiter::hit($key, 60);
        RateLimiter::hit($ipKey, 60);
        $this->otp->send($phone);

        // Only the provider knows the OTP. Bind its challenge to this browser.
        $token = Str::random(64);
        $now = time();
        DB::table('xac_thuc_otp')->upsert([[
            'so_dien_thoai' => $phone, 'ma_yeu_cau' => (string) Str::uuid(),
            'ma_otp_hmac' => hash_hmac('sha256', $token, config('app.key')),
            'tao_luc' => $now, 'het_han_luc' => $now + 300, 'so_lan_thu' => 0, 'da_dung_luc' => null,
        ]], ['so_dien_thoai']);
        $r->session()->put('store.otp_token', $token);

        return [];
    }

    private function verifyOtp(Request $r): array
    {
        $data = $r->validate(['phone' => ['required', 'string', 'regex:/^0[0-9]{9}$/'], 'code' => ['required', 'regex:/^[0-9]{6}$/']]);
        $token = $r->session()->get('store.otp_token');
        $challenge = DB::table('xac_thuc_otp')->where('so_dien_thoai', $data['phone'])
            ->where('ma_otp_hmac', hash_hmac('sha256', (string) $token, config('app.key')))
            ->whereNull('da_dung_luc');
        $attempt = (clone $challenge)->where('het_han_luc', '>', time())->where('so_lan_thu', '<', 5);
        if (! $token || ! $attempt->increment('so_lan_thu')) {
            throw ValidationException::withMessages(['code' => 'Mã đã dùng, hết hạn hoặc vượt số lần thử.']);
        }

        $this->otp->verify($data['phone'], (string) $data['code']);
        $customerId = DB::transaction(function () use ($data, $challenge) {
            $now = time();
            if (! $challenge->where('het_han_luc', '>', $now)->update(['da_dung_luc' => $now])) {
                return null;
            }
            $customer = DB::table('khach_hang')->where('so_dien_thoai', $data['phone'])->first();
            if ($customer) {
                DB::table('khach_hang')->where('ma_khach_hang', $customer->ma_khach_hang)->update(['xac_minh_so_dien_thoai_luc' => now()]);

                return $customer->ma_khach_hang;
            }

            return DB::table('khach_hang')->insertGetId(['so_dien_thoai' => $data['phone'],
                'ho_ten' => 'Khách hàng '.substr($data['phone'], -4), 'xac_minh_so_dien_thoai_luc' => now()], 'ma_khach_hang');
        });
        if (! $customerId) {
            throw ValidationException::withMessages(['code' => 'Mã không đúng, đã dùng, hết hạn hoặc vượt số lần thử.']);
        }
        $r->session()->forget('store.otp_token');
        $r->session()->regenerate(true);
        $r->session()->put('store.customer_id', $customerId);

        return [];
    }

    private function checkout(Request $r): array
    {
        $data = $r->validate(['ten_nguoi_nhan' => 'required|string|min:2|max:80',
            'so_dien_thoai_nhan' => ['required', 'regex:/^0[0-9]{9}$/'], 'dia_chi_giao' => 'required|string|min:10|max:255',
            'ghi_chu' => 'nullable|string|max:2000', 'cart' => 'required|array|min:1|max:50',
            'cart.*.ma_quy_cach' => 'required|integer|distinct', 'cart.*.so_luong' => 'required|integer|min:1|max:10000']);
        $order = $this->orders->place($data, $this->snapshot->customer($r)?->ma_khach_hang);
        $this->rememberOrder($r, $order->ma_don_hang);

        return ['order' => $order];
    }

    private function lookup(Request $r): array
    {
        $data = $r->validate(['code' => 'required|string|max:64', 'phone' => ['required', 'regex:/^0[0-9]{9}$/']]);
        $order = DB::table('don_hang')->where('ma_tra_cuu', $data['code'])->where('so_dien_thoai_nhan', $data['phone'])->first();
        abort_unless($order, 404, 'Mã đơn và số điện thoại không khớp.');
        $this->rememberOrder($r, $order->ma_don_hang);

        return ['order' => $order];
    }

    private function rememberOrder(Request $r, int $id): void
    {
        if ($r->session()->hasAny(['store.customer_id', 'store.admin_id'])) {
            return;
        }

        // The old guest_order_ids also contained account orders. Never reuse that list.
        $r->session()->put('store.guest_orders', array_slice(array_values(array_unique([
            ...$r->session()->get('store.guest_orders', []), $id,
        ])), -20));
    }

    private function profile(Request $r): array
    {
        $data = $r->validate(['ho_ten' => 'required|string|min:2|max:80', 'email' => 'nullable|email|max:254', 'dia_chi' => 'nullable|string|max:255']);
        DB::table('khach_hang')->where('ma_khach_hang', $this->snapshot->customer($r)->ma_khach_hang)->update($data);

        return [];
    }

    private function review(Request $r): array
    {
        $data = $r->validate(['ma_san_pham' => 'required|integer|exists:san_pham,ma_san_pham', 'so_sao' => 'required|integer|min:1|max:5',
            'binh_luan' => 'required|string|min:1|max:5000']);
        DB::table('danh_gia_san_pham')->updateOrInsert(['ma_san_pham' => $data['ma_san_pham'],
            'ma_khach_hang' => $this->snapshot->customer($r)->ma_khach_hang], ['so_sao' => $data['so_sao'], 'binh_luan' => $data['binh_luan'], 'ngay_tao' => now()]);

        return [];
    }

    private function orderStatus(Request $r): array
    {
        $data = $r->validate(['id' => 'required|integer|exists:don_hang,ma_don_hang',
            'status' => ['required', Rule::in(array_keys(StoreOrders::TRANSITIONS))], 'reason' => 'nullable|string|max:2000']);
        $this->orders->transition($data['id'], $data['status'], $data['reason'] ?? null);

        return [];
    }

    private function remove(string $table, string $column, int $id): array
    {
        abort_unless(DB::table($table)->where($column, $id)->delete(), 404, 'Không tìm thấy bản ghi.');

        return [];
    }

    private function toggle(string $table, string $column, string $flag, int $id): array
    {
        DB::transaction(function () use ($table, $column, $flag, $id) {
            $row = DB::table($table)->where($column, $id)->lockForUpdate()->first();
            abort_unless($row, 404);
            DB::table($table)->where($column, $id)->update([$flag => $row->$flag ? 0 : 1]);
        });

        return [];
    }

    private function removePromotion(int $id): array
    {
        return DB::transaction(function () use ($id) {
            DB::table('quy_cach_khuyen_mai')->where('ma_khuyen_mai', $id)->delete();

            return $this->remove('khuyen_mai', 'ma_khuyen_mai', $id);
        });
    }

    private function togglePromotion(Request $r): array
    {
        $data = $r->validate(['ma_san_pham' => 'required|integer|exists:san_pham,ma_san_pham',
            'ma_khuyen_mai' => 'required|integer|exists:khuyen_mai,ma_khuyen_mai']);
        DB::transaction(function () use ($data) {
            $product = $data['ma_san_pham'];
            DB::table('san_pham')->where('ma_san_pham', $product)->lockForUpdate()->firstOrFail();
            $promotions = StoreCatalog::commonPromotions()->where('qc.ma_san_pham', $product)->pluck('ma_khuyen_mai');
            $id = $data['ma_khuyen_mai'];
            $this->catalog->syncProductPromotions($product, $promotions->contains($id)
                ? $promotions->diff([$id])->all()
                : $promotions->push($id)->all());
        });

        return [];
    }

    private function stock(Request $r): array
    {
        $data = $r->validate([
            'id' => 'required|integer|exists:quy_cach,ma_quy_cach',
            'quantity' => 'required|integer|min:0|max:1000000',
            'so_luong_ton_hien_tai' => 'required|integer|between:0,4294967295',
        ]);

        DB::transaction(function () use ($data) {
            $query = DB::table('quy_cach')->where('ma_quy_cach', $data['id']);
            $variant = (clone $query)->lockForUpdate()->firstOrFail();
            abort_if((int) $variant->so_luong_ton !== (int) $data['so_luong_ton_hien_tai'],
                409, 'Tồn kho đã thay đổi. Tải lại trước khi điều chỉnh.');
            $query->update(['so_luong_ton' => $data['quantity']]);
        }, 3);

        return [];
    }

    private function importStock(Request $r): array
    {
        $data = $r->validate(['ma_phieu' => 'nullable|string|max:80', 'nha_cung_cap' => 'required|string|max:255', 'ghi_chu' => 'nullable|string|max:2000',
            'items' => 'required|array|min:1|max:100', 'items.*.ma_quy_cach' => 'required|integer|distinct|exists:quy_cach,ma_quy_cach',
            'items.*.so_luong_nhap' => 'required|integer|min:1|max:100000', 'items.*.don_gia_nhap' => 'required|integer|min:1|max:1000000000']);
        $receipt = DB::transaction(function () use ($data, $r) {
            $details = [];
            $variants = DB::table('quy_cach')->whereIn('ma_quy_cach', array_column($data['items'], 'ma_quy_cach'))->orderBy('ma_quy_cach')->lockForUpdate()->get()->keyBy('ma_quy_cach');
            foreach ($data['items'] as $item) {
                $variant = $variants[$item['ma_quy_cach']];
                $product = DB::table('san_pham')->where('ma_san_pham', $variant->ma_san_pham)->first();
                DB::table('quy_cach')->where('ma_quy_cach', $variant->ma_quy_cach)->increment('so_luong_ton', $item['so_luong_nhap']);
                $details[] = [...$item, 'ma_san_pham' => $product->ma_san_pham, 'sku' => $variant->sku, 'ten_san_pham' => $product->ten_san_pham,
                    'ten_quy_cach' => $variant->ten_quy_cach, 'ton_truoc' => $variant->so_luong_ton, 'ton_sau' => $variant->so_luong_ton + $item['so_luong_nhap']];
            }

            return ['ma_phieu' => ($data['ma_phieu'] ?? null) ?: 'PN'.now()->format('YmdHis').Str::upper(Str::random(4)),
                'ngay_nhap' => now()->format('Y-m-d H:i:s'), 'nha_cung_cap' => $data['nha_cung_cap'],
                'nguoi_nhap' => $this->snapshot->admin($r)->ten_dang_nhap, 'ghi_chu' => $data['ghi_chu'] ?? null,
                'tong_so_luong' => array_sum(array_column($details, 'so_luong_nhap')),
                'tong_gia_tri' => array_sum(array_map(fn ($d) => $d['so_luong_nhap'] * $d['don_gia_nhap'], $details)), 'chi_tiet' => $details];
        });
        $r->session()->put('store.stock_receipts', array_slice([$receipt, ...$r->session()->get('store.stock_receipts', [])], 0, 100));

        return ['receipt' => $receipt];
    }

    private function addAdmin(Request $r): array
    {
        $data = $r->validate(['username' => 'required|string|max:100|unique:quan_tri_vien,ten_dang_nhap', 'password' => 'required|string|min:8|max:200']);
        DB::table('quan_tri_vien')->insert(['ten_dang_nhap' => $data['username'], 'mat_khau_bam' => Hash::make($data['password'])]);

        return [];
    }

    private function toggleAdmin(Request $r): array
    {
        abort_if($r->integer('id') === $this->snapshot->admin($r)->ma_quan_tri_vien, 422, 'Không thể khóa tài khoản đang đăng nhập.');

        return $this->toggle('quan_tri_vien', 'ma_quan_tri_vien', 'dang_hoat_dong', $r->integer('id'));
    }
}
