import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronRight,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  formatDateTime,
  formatVND,
  getDefaultVariant,
  getEffectiveVariantPrice,
  getOrderItems,
  getOrderSubtotal,
  getOrderTotal,
  getVoucherLabel,
  getProductPrimaryImage,
  getVariantPrimaryImage,
  handleImageError,
  ORDER_STATUS_META,
} from '../utils/format';

export const AccountLayout: React.FC = () => {
  const { db, currentCustomer, logoutCustomer } = useStore();
  const navigate = useNavigate();

  if (!currentCustomer) return null;

  const myOrderCount = db.don_hang.filter(
    (d) =>
      d.ma_khach_hang === currentCustomer.ma_khach_hang
  ).length;

  const myReviewCount = db.danh_gia_san_pham.filter(
    (r) => r.ma_khach_hang === currentCustomer.ma_khach_hang
  ).length;

  const displayName = currentCustomer.ho_ten?.trim() || 'Khách hàng';
  const avatarChar = displayName.charAt(0).toUpperCase();

  const handleLogout = async () => {
    if (!(await logoutCustomer()).ok) return;
    navigate('/');
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[270px_minmax(0,1fr)] items-start">
      <aside className="rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 shadow-xs lg:sticky lg:top-24">
        <div className="flex items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-base font-extrabold text-white"
              aria-hidden="true"
            >
              {avatarChar}
            </span>
            <div className="min-w-0">
              <strong className="block truncate text-sm font-extrabold text-stone-900">
                {displayName}
              </strong>
              <span className="block font-mono text-xs text-stone-500">
                {currentCustomer.so_dien_thoai}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700 lg:hidden"
            onClick={handleLogout}
          >
            <LogOut size={13} /> Thoát
          </button>
        </div>

        <nav
          className="mt-3 flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
          aria-label="Menu tài khoản"
        >
          <NavLink
            to="/thong-tin-khach-hang/thong-tin-ca-nhan"
            className={({ isActive }) =>
              `flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                isActive
                  ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200/80'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`
            }
          >
            <span className="inline-flex items-center gap-2.5">
              <User size={16} />
              <span>Hồ sơ cá nhân</span>
            </span>
          </NavLink>

          <NavLink
            to="/thong-tin-khach-hang/don-hang"
            className={({ isActive }) =>
              `flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                isActive
                  ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200/80'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`
            }
          >
            <span className="inline-flex items-center gap-2.5">
              <Package size={16} />
              <span>Đơn hàng</span>
            </span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
              {myOrderCount}
            </span>
          </NavLink>

          <NavLink
            to="/thong-tin-khach-hang/danh-gia"
            className={({ isActive }) =>
              `flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                isActive
                  ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200/80'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`
            }
          >
            <span className="inline-flex items-center gap-2.5">
              <Star size={16} />
              <span>Đã đánh giá</span>
            </span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-700">
              {myReviewCount}
            </span>
          </NavLink>
        </nav>

        <div className="mt-4 hidden border-t border-stone-100 pt-4 lg:block">
          <button
            type="button"
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-4 text-xs font-bold text-stone-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            onClick={handleLogout}
          >
            <LogOut size={15} /> Đăng xuất tài khoản
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { currentCustomer, updateCustomerProfile } = useStore();
  const [hoTen, setHoTen] = useState(currentCustomer?.ho_ten ?? '');
  const [email, setEmail] = useState(currentCustomer?.email ?? '');
  const [diaChi, setDiaChi] = useState(currentCustomer?.dia_chi ?? '');

  useEffect(() => {
    if (!currentCustomer) return;
    setHoTen(currentCustomer.ho_ten ?? '');
    setEmail(currentCustomer.email ?? '');
    setDiaChi(currentCustomer.dia_chi ?? '');
  }, [currentCustomer]);

  if (!currentCustomer) return null;

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-5">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">Hồ sơ khách hàng</h2>
          <p className="mt-1 text-xs sm:text-sm text-stone-500">
            Quản lý thông tin liên hệ và địa chỉ giao hàng mặc định của bạn.
          </p>
        </div>
        {currentCustomer.xac_minh_so_dien_thoai_luc && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700 ring-1 ring-brand-200/80">
            <ShieldCheck size={14} /> Đã xác minh OTP ·{' '}
            {formatDateTime(currentCustomer.xac_minh_so_dien_thoai_luc)}
          </span>
        )}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await updateCustomerProfile({ ho_ten: hoTen, email, dia_chi: diaChi });
        }}
        className="mt-6 space-y-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-700">
              Số điện thoại đăng nhập
            </label>
            <input
              className="h-11 w-full cursor-not-allowed rounded-xl border border-stone-200 bg-stone-100 px-3.5 font-mono text-sm font-semibold text-stone-500"
              value={currentCustomer.so_dien_thoai}
              disabled
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-700">Họ và tên</label>
            <input
              className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              placeholder="Nhập họ và tên của bạn"
              value={hoTen}
              onChange={(e) => setHoTen(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-stone-700">
            Email nhận thông báo / hóa đơn
          </label>
          <input
            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            type="email"
            placeholder="example@email.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-bold text-stone-700">
            Địa chỉ giao hàng mặc định
          </label>
          <textarea
            className="w-full rounded-xl border border-stone-300 bg-white p-3.5 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            rows={3}
            placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố"
            value={diaChi}
            onChange={(e) => setDiaChi(e.target.value)}
          />
        </div>

        <div className="pt-2">
          <button
            type="submit"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white transition-colors hover:bg-brand-700"
          >
            <Save size={15} />
            <span>Lưu thông tin hồ sơ</span>
          </button>
        </div>
      </form>
    </div>
  );
};

export const CustomerOrdersPage: React.FC = () => {
  const { db, currentCustomer } = useStore();
  if (!currentCustomer) return null;

  const myOrders = db.don_hang.filter(
    (d) =>
      d.ma_khach_hang === currentCustomer.ma_khach_hang
  );

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs">
      <div className="border-b border-stone-100 pb-4">
        <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
          Đơn hàng của tôi ({myOrders.length})
        </h2>
        <p className="mt-1 text-xs sm:text-sm text-stone-500">
          Theo dõi trạng thái xử lý và lịch sử các đơn hàng đã đặt tại Siêu thị DT.
        </p>
      </div>

      {myOrders.length === 0 ? (
        <div className="py-12 text-center">
          <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
            <ShoppingBag size={24} />
          </span>
          <p className="text-sm font-medium text-stone-500">Bạn chưa có đơn hàng nào.</p>
          <Link
            to="/?scroll=san-pham"
            state={{ scrollToProducts: Date.now() }}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          >
            Khám phá sản phẩm
          </Link>
        </div>
      ) : (
        <div className="mt-5">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-stone-200/90">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-stone-200 bg-stone-50 text-xs font-bold uppercase tracking-wider text-stone-500">
                  <th className="whitespace-nowrap px-3.5 py-3">Mã tra cứu</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Ngày đặt</th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-center">Sản phẩm</th>
                  <th className="whitespace-nowrap px-3.5 py-3">Trạng thái</th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-right">Tổng tiền</th>
                  <th className="whitespace-nowrap px-3.5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {myOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.trang_thai];
                  const itemCount = getOrderItems(db, o.ma_don_hang).reduce(
                    (s, it) => s + it.so_luong,
                    0
                  );
                  return (
                    <tr key={o.ma_don_hang} className="hover:bg-stone-50/70 transition-colors">
                      <td className="whitespace-nowrap px-3.5 py-3.5 font-mono text-[13px] font-bold text-stone-900">
                        {o.ma_tra_cuu}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-[13px] text-stone-600 tabular-nums">
                        {formatDateTime(o.ngay_dat)}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-center text-[13px] font-medium text-stone-700">
                        {itemCount} SP
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5">
                        <span
                          className="inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold"
                          style={{ background: meta.bg, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-right text-[13.5px] font-extrabold text-brand-700 tabular-nums">
                        {formatVND(getOrderTotal(db, o))}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-3.5 text-right">
                        <Link
                          to={`/thong-tin-khach-hang/don-hang/${o.ma_tra_cuu}`}
                          className="group inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-brand-200/90 bg-brand-50/70 px-3 py-1.5 text-xs font-bold text-brand-700 transition-all hover:border-brand-600 hover:bg-brand-600 hover:text-white"
                        >
                          <span>Chi tiết</span>
                          <ChevronRight
                            size={14}
                            className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                          />
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {myOrders.map((o) => {
              const meta = ORDER_STATUS_META[o.trang_thai];
              const items = getOrderItems(db, o.ma_don_hang);
              const itemCount = items.reduce((s, it) => s + it.so_luong, 0);
              return (
                <Link
                  key={o.ma_don_hang}
                  to={`/thong-tin-khach-hang/don-hang/${o.ma_tra_cuu}`}
                  className="block rounded-2xl border border-stone-200/90 bg-stone-50/50 p-4 transition-colors hover:border-brand-300 hover:bg-white"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-mono text-sm font-extrabold text-stone-900">
                      {o.ma_tra_cuu}
                    </strong>
                    <span
                      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                      style={{ background: meta.bg, color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </div>

                  <div className="mt-2 space-y-1 text-xs text-stone-500">
                    <div>Ngày đặt: {formatDateTime(o.ngay_dat)}</div>
                    <div className="line-clamp-1 text-stone-700">
                      {itemCount} SP
                      {items[0]
                        ? ` · ${items[0].ten_san_pham_luc_dat} (${items[0].ten_quy_cach_luc_dat})`
                        : ''}
                      {items.length > 1 ? ` (+${items.length - 1} loại khác)` : ''}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-stone-200/70 pt-2.5">
                    <strong className="text-sm font-extrabold text-red-700">
                      {formatVND(getOrderTotal(db, o))}
                    </strong>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-600">
                      Xem chi tiết <ChevronRight size={14} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export const CustomerOrderDetailPage: React.FC = () => {
  const { orderCode } = useParams<{ orderCode: string }>();
  const { db } = useStore();
  const order = db.don_hang.find((d) => d.ma_tra_cuu === orderCode);

  if (!order) {
    return (
      <div className="rounded-2xl border border-stone-200/90 bg-white p-8 text-center shadow-xs">
        <h3 className="text-base font-bold text-stone-900">Không tìm thấy đơn hàng {orderCode}</h3>
        <Link
          to="/thong-tin-khach-hang/don-hang"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:border-brand-500"
        >
          <ArrowLeft size={14} /> Quay lại danh sách đơn hàng
        </Link>
      </div>
    );
  }

  const items = getOrderItems(db, order.ma_don_hang);
  const subtotal = getOrderSubtotal(db, order.ma_don_hang);
  const total = getOrderTotal(db, order);
  const meta = ORDER_STATUS_META[order.trang_thai];

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <Link
            to="/thong-tin-khach-hang/don-hang"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700"
          >
            <ArrowLeft size={14} /> Danh sách đơn hàng
          </Link>
          <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-stone-900">
            Đơn hàng <span className="font-mono">{order.ma_tra_cuu}</span>
          </h2>
        </div>
        <span
          className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
          style={{ background: meta.bg, color: meta.color }}
        >
          {meta.label}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 space-y-2.5 text-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Thông tin người nhận
          </div>
          <div className="flex items-center gap-2 text-stone-900">
            <User size={15} className="shrink-0 text-brand-600" />
            <strong>{order.ten_nguoi_nhan}</strong>
          </div>
          <div className="flex items-center gap-2 text-stone-700">
            <Phone size={15} className="shrink-0 text-brand-600" />
            <span className="font-mono">{order.so_dien_thoai_nhan}</span>
          </div>
          <div className="flex items-start gap-2 text-stone-700">
            <MapPin size={15} className="mt-0.5 shrink-0 text-brand-600" />
            <span>{order.dia_chi_giao}</span>
          </div>
        </div>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 space-y-2.5 text-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Thời gian &amp; thanh toán
          </div>
          <div className="flex items-center gap-2 text-stone-700">
            <Calendar size={15} className="shrink-0 text-brand-600" />
            <span>Ngày đặt: {formatDateTime(order.ngay_dat)}</span>
          </div>
          <div className="flex items-center gap-2 text-stone-700">
            <Package size={15} className="shrink-0 text-brand-600" />
            <span>Thanh toán khi nhận hàng (COD)</span>
          </div>
          {order.thu_cod_luc && (
            <div className="flex items-center gap-2 text-brand-700 font-medium">
              <ShieldCheck size={15} className="shrink-0" />
              <span>Thu COD lúc: {formatDateTime(order.thu_cod_luc)}</span>
            </div>
          )}
          {order.giao_that_bai_luc && (
            <div className="text-xs font-semibold text-amber-800">
              Giao thất bại lúc: {formatDateTime(order.giao_that_bai_luc)}
              {order.ly_do_giao_that_bai ? ` (${order.ly_do_giao_that_bai})` : ''}
            </div>
          )}
          {order.hoan_kho_luc && (
            <div className="text-xs text-stone-500">
              Đã hoàn kho lúc: {formatDateTime(order.hoan_kho_luc)}
            </div>
          )}
          {order.ghi_chu && (
            <div className="text-xs text-stone-600 border-t border-stone-200/80 pt-2">
              Ghi chú: {order.ghi_chu}
            </div>
          )}
        </div>
      </div>

      {/* Desktop Items Table */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-stone-200/90">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50 text-xs font-bold uppercase tracking-wider text-stone-500">
              <th className="px-4 py-3">Sản phẩm &amp; Quy cách</th>
              <th className="px-4 py-3">Đơn giá</th>
              <th className="px-4 py-3 text-center">SL</th>
              <th className="px-4 py-3 text-right">Thành tiền</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {items.map((it) => (
              <tr key={`${it.ma_don_hang}-${it.ma_quy_cach}`}>
                <td className="px-4 py-3">
                  <div className="font-bold text-stone-900">{it.ten_san_pham_luc_dat}</div>
                  <div className="text-xs text-stone-500">{it.ten_quy_cach_luc_dat}</div>
                </td>
                <td className="px-4 py-3 text-stone-700">{formatVND(it.don_gia_luc_dat)}</td>
                <td className="px-4 py-3 text-center font-semibold">{it.so_luong}</td>
                <td className="px-4 py-3 text-right font-extrabold text-stone-900">
                  {formatVND(it.don_gia_luc_dat * it.so_luong)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Items List */}
      <div className="space-y-2.5 md:hidden">
        {items.map((it) => (
          <div
            key={`${it.ma_don_hang}-${it.ma_quy_cach}`}
            className="rounded-xl border border-stone-200/80 bg-stone-50/50 p-3.5 space-y-1"
          >
            <strong className="block text-sm font-bold text-stone-900">
              {it.ten_san_pham_luc_dat}
            </strong>
            <span className="block text-xs text-stone-500">
              Quy cách: {it.ten_quy_cach_luc_dat}
            </span>
            <div className="flex items-center justify-between pt-1 text-xs text-stone-600">
              <span>
                {formatVND(it.don_gia_luc_dat)} × {it.so_luong}
              </span>
              <strong className="text-sm font-extrabold text-stone-900">
                {formatVND(it.don_gia_luc_dat * it.so_luong)}
              </strong>
            </div>
          </div>
        ))}
      </div>

      <div className="ml-auto max-w-sm space-y-2 rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 text-sm">
        <div className="flex justify-between text-stone-600">
          <span>Tạm tính</span>
          <span className="font-semibold text-stone-900">{formatVND(subtotal)}</span>
        </div>
        <div className="flex justify-between text-stone-600">
          <span>Phí giao hàng</span>
          <span className="font-semibold text-stone-900">
            {order.phi_giao_hang === 0 ? 'Miễn phí' : formatVND(order.phi_giao_hang)}
          </span>
        </div>
        {order.vouchers?.map((v) => (
          <div key={v.ma_voucher} className="flex justify-between gap-3 text-emerald-700">
            <span>{getVoucherLabel(v)}</span>
            <span className="whitespace-nowrap font-semibold">−{formatVND(v.so_tien_giam)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-stone-200 pt-2.5 text-base font-extrabold">
          <span className="text-stone-900">Tổng cộng</span>
          <strong className="text-red-700">{formatVND(total)}</strong>
        </div>
      </div>
    </div>
  );
};

export const CustomerReviewsPage: React.FC = () => {
  const { db, currentCustomer, addToCart, submitReview, deleteReview } = useStore();
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);
  const [editStars, setEditStars] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [editError, setEditError] = useState('');
  const [deletingReviewId, setDeletingReviewId] = useState<number | null>(null);
  if (!currentCustomer) return null;

  const allMyReviews = db.danh_gia_san_pham
    .filter((r) => r.ma_khach_hang === currentCustomer.ma_khach_hang)
    .slice()
    .sort((a, b) => b.ngay_tao.localeCompare(a.ngay_tao));

  const myReviews =
    starFilter === null
      ? allMyReviews
      : allMyReviews.filter((r) => r.so_sao === starFilter);

  const avgStars =
    allMyReviews.length > 0
      ? (allMyReviews.reduce((sum, r) => sum + r.so_sao, 0) / allMyReviews.length).toFixed(1)
      : null;

  return (
    <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-xs space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
        <div>
          <h2 className="text-lg sm:text-xl font-extrabold text-stone-900">
            Sản phẩm đã đánh giá ({allMyReviews.length})
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-stone-500">
            Xem lại các sản phẩm bạn đã gửi nhận xét và đánh giá tại Siêu thị DT.
          </p>
        </div>
        {avgStars && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
            <Star size={14} fill="#f59e0b" color="#f59e0b" />
            Trung bình {avgStars} / 5
          </span>
        )}
      </div>

      {allMyReviews.length > 1 && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo số sao">
          <button
            type="button"
            className={`inline-flex h-10 sm:h-8 shrink-0 items-center justify-center rounded-xl border px-3 text-xs font-bold leading-none transition-colors ${
              starFilter === null
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-brand-400'
            }`}
            onClick={() => setStarFilter(null)}
          >
            Tất cả ({allMyReviews.length})
          </button>
          {[5, 4, 3, 2, 1].map((s) => {
            const count = allMyReviews.filter((r) => r.so_sao === s).length;
            if (count === 0) return null;
            const active = starFilter === s;
            return (
              <button
                key={s}
                type="button"
                className={`inline-flex h-10 sm:h-8 shrink-0 items-center justify-center gap-1 rounded-xl border px-3 text-xs font-bold leading-none transition-colors ${
                  active
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-brand-400'
                }`}
                onClick={() => setStarFilter(active ? null : s)}
              >
                {s} <Star size={12} className="shrink-0" fill="#f59e0b" color="#f59e0b" /> ({count})
              </button>
            );
          })}
        </div>
      )}

      {allMyReviews.length === 0 ? (
        <div className="py-12 text-center">
          <span className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
            <Star size={24} />
          </span>
          <p className="text-sm font-medium text-stone-500">Bạn chưa đánh giá sản phẩm nào.</p>
          <Link
            to="/?scroll=san-pham"
            state={{ scrollToProducts: Date.now() }}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-xs font-bold text-white hover:bg-brand-700"
          >
            Khám phá sản phẩm
          </Link>
        </div>
      ) : myReviews.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm text-stone-500">Không có đánh giá nào ở mức {starFilter} sao.</p>
          <button
            type="button"
            className="mt-3 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700"
            onClick={() => setStarFilter(null)}
          >
            Xem tất cả đánh giá
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {myReviews.map((rv) => {
            const product = db.san_pham.find((p) => p.ma_san_pham === rv.ma_san_pham);
            const defaultVariant = product
              ? getDefaultVariant(db, product.ma_san_pham, true)
              : null;
            const category = product
              ? db.danh_muc.find((c) => c.ma_danh_muc === product.ma_danh_muc)
              : null;
            const productUrl = product
              ? defaultVariant
                ? `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}?qc=${defaultVariant.ma_quy_cach}`
                : `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}`
              : '/?scroll=san-pham';
            const priceInfo =
              product && defaultVariant
                ? getEffectiveVariantPrice(db, defaultVariant.ma_quy_cach, defaultVariant.gia_ban)
                : null;
            const thumbSrc = defaultVariant
              ? getVariantPrimaryImage(db, defaultVariant.ma_quy_cach)
              : getProductPrimaryImage(db, rv.ma_san_pham);

            return (
              <article
                key={rv.ma_danh_gia}
                className="rounded-2xl border border-stone-200/90 bg-stone-50/40 p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start gap-3.5">
                  <Link
                    to={productUrl}
                    className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-white"
                  >
                    <img
                      src={thumbSrc}
                      alt={product?.ten_san_pham || `Sản phẩm #${rv.ma_san_pham}`}
                      onError={handleImageError}
                      className="h-full w-full object-cover"
                    />
                  </Link>

                  <div className="min-w-0 flex-1">
                    <Link
                      to={productUrl}
                      className="line-clamp-1 text-sm sm:text-base font-extrabold text-stone-900 hover:text-brand-700"
                    >
                      {product?.ten_san_pham || `Sản phẩm #${rv.ma_san_pham}`}
                    </Link>
                    <div className="mt-0.5 flex flex-wrap gap-1.5 text-xs text-stone-500">
                      {category && <span>{category.ten_danh_muc}</span>}
                      {product?.thuong_hieu && <span>· {product.thuong_hieu}</span>}
                      {defaultVariant && <span>· {defaultVariant.ten_quy_cach}</span>}
                    </div>
                    {priceInfo && (
                      <div className="mt-1 flex items-center gap-2 text-sm">
                        <strong className="font-extrabold text-brand-700">
                          {formatVND(priceInfo.finalPrice)}
                        </strong>
                        {priceInfo.discountPercent > 0 && (
                          <del className="text-xs text-stone-400">
                            {formatVND(priceInfo.originalPrice)}
                          </del>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="hidden sm:flex shrink-0 items-center gap-2">
                    <Link
                      to={productUrl}
                      className="group inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-3 text-xs font-bold text-stone-700 transition-colors hover:border-brand-500 hover:bg-brand-50/50 hover:text-brand-700"
                    >
                      <span>Xem sản phẩm</span>
                      <ChevronRight
                        size={14}
                        className="shrink-0 text-stone-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
                      />
                    </Link>
                    {defaultVariant && defaultVariant.so_luong_ton > 0 && (
                      <button
                        type="button"
                        className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-600 px-3.5 text-xs font-bold text-white transition-colors hover:bg-brand-700"
                        onClick={() => addToCart(defaultVariant.ma_quy_cach, 1)}
                      >
                        <ShoppingCart size={13} className="shrink-0" />
                        <span>Mua lại</span>
                      </button>
                    )}
                  </div>
                </div>

                {editingReviewId === rv.ma_danh_gia ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setEditError('');
                      const res = await submitReview(rv.ma_san_pham, editStars, editComment);
                      if (!res.ok) {
                        setEditError(res.error ?? 'Không thể cập nhật đánh giá');
                        return;
                      }
                      setEditingReviewId(null);
                    }}
                    className="space-y-3 border-t border-stone-200/70 pt-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-stone-700">Đánh giá của bạn:</span>
                        <div className="inline-flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => setEditStars(n)}
                              className="p-0.5"
                              aria-label={`${n} sao`}
                            >
                              <Star
                                size={18}
                                fill={n <= editStars ? '#f59e0b' : 'none'}
                                color={n <= editStars ? '#f59e0b' : '#cbd5e1'}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <span className="text-xs font-bold text-amber-700">{editStars}.0 / 5</span>
                    </div>

                    {editError && (
                      <div className="text-xs font-semibold text-red-600">{editError}</div>
                    )}

                    <textarea
                      rows={3}
                      className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      value={editComment}
                      onChange={(e) => setEditComment(e.target.value)}
                      placeholder="Nhập nội dung nhận xét..."
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReviewId(null);
                          setEditError('');
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-bold text-stone-700 hover:bg-stone-50"
                      >
                        <X size={13} /> Hủy
                      </button>
                      <button
                        type="submit"
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 px-3.5 text-xs font-bold text-white hover:bg-brand-700"
                      >
                        <Check size={13} /> Lưu thay đổi
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/70 pt-3">
                      <span
                        className="inline-flex items-center gap-1 text-xs font-bold text-stone-800"
                        aria-label={`${rv.so_sao} trên 5 sao`}
                      >
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star
                            key={n}
                            size={14}
                            fill={n <= rv.so_sao ? '#f59e0b' : 'none'}
                            color={n <= rv.so_sao ? '#f59e0b' : '#cbd5e1'}
                          />
                        ))}
                        <strong className="ml-1">{rv.so_sao}.0</strong>
                      </span>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                          <Calendar size={12} /> {formatDateTime(rv.ngay_tao)}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingReviewId(rv.ma_danh_gia);
                            setEditStars(rv.so_sao);
                            setEditComment(rv.binh_luan);
                            setEditError('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700"
                        >
                          <Pencil size={12} /> Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingReviewId(rv.ma_danh_gia)}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-bold text-red-600 transition-colors hover:bg-red-100"
                        >
                          <Trash2 size={12} /> Xóa
                        </button>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-stone-700">{rv.binh_luan}</p>
                  </>
                )}

                <div className="flex sm:hidden items-center gap-2 pt-1">
                  <Link
                    to={productUrl}
                    className="inline-flex h-10 flex-[1.15] items-center justify-center gap-1 whitespace-nowrap rounded-xl border border-stone-200 bg-white px-2.5 text-xs font-bold text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700"
                  >
                    <span>Xem sản phẩm</span>
                    <ChevronRight size={14} className="shrink-0 text-stone-400" />
                  </Link>
                  {defaultVariant && defaultVariant.so_luong_ton > 0 && (
                    <button
                      type="button"
                      className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-brand-600 px-2.5 text-xs font-bold text-white transition-colors hover:bg-brand-700"
                      onClick={() => addToCart(defaultVariant.ma_quy_cach, 1)}
                    >
                      <ShoppingCart size={13.5} className="shrink-0" />
                      <span>Mua lại</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={deletingReviewId !== null}
        title="Xóa đánh giá này?"
        description="Nhận xét và số sao bạn đã gửi cho sản phẩm này sẽ bị xóa vĩnh viễn."
        confirmLabel="Xóa đánh giá"
        variant="danger"
        onConfirm={() => {
          if (deletingReviewId !== null) {
            deleteReview(deletingReviewId);
            if (editingReviewId === deletingReviewId) {
              setEditingReviewId(null);
            }
          }
          setDeletingReviewId(null);
        }}
        onCancel={() => setDeletingReviewId(null)}
      />
    </div>
  );
};
