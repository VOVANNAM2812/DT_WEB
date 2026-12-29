import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Lock,
  Mail,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import { CheckoutVouchers, useCheckoutVouchers } from './CheckoutVouchers';
import { CheckoutAddress } from './CheckoutAddress';
import { useStore } from '../context/StoreContext';
import {
  formatDateTime,
  formatVND,
  getEffectiveVariantPrice,
  getOrderItems,
  getOrderSubtotal,
  getOrderTotal,
  getVariantPrimaryImage,
  getVoucherLabel,
  handleImageError,
  ORDER_STATUS_META,
} from '../utils/format';

type CartConfirmAction =
  | null
  | { type: 'remove_item'; variantId: number; productName: string }
  | { type: 'clear_all' };

export const CartPage: React.FC = () => {
  const { db, cart, updateCartQty, removeFromCart, clearCart, settings } = useStore();
  const [confirmAction, setConfirmAction] = useState<CartConfirmAction>(null);

  useEffect(() => {
    if (!confirmAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmAction(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmAction]);

  const handleDecreaseQty = (variantId: number, productName: string, currentQty: number) => {
    if (currentQty <= 1) {
      setConfirmAction({ type: 'remove_item', variantId, productName });
    } else {
      updateCartQty(variantId, currentQty - 1);
    }
  };

  const handleConfirmDelete = () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'clear_all') {
      clearCart();
    } else {
      removeFromCart(confirmAction.variantId);
    }
    setConfirmAction(null);
  };

  const items = useMemo(
    () =>
      cart
        .map((c) => {
          const qc = db.quy_cach.find((q) => q.ma_quy_cach === c.ma_quy_cach);
          if (!qc) return null;
          const sp = db.san_pham.find((p) => p.ma_san_pham === qc.ma_san_pham);
          if (!sp) return null;
          const pricing = getEffectiveVariantPrice(db, qc.ma_quy_cach, qc.gia_ban);
          return {
            sp,
            qc,
            so_luong: c.so_luong,
            image: getVariantPrimaryImage(db, qc.ma_quy_cach),
            ...pricing,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [cart, db]
  );

  const totalQty = items.reduce((s, i) => s + i.so_luong, 0);
  const subtotal = items.reduce((s, i) => s + i.finalPrice * i.so_luong, 0);
  const shippingFee =
    subtotal === 0 || subtotal >= settings.freeShippingThreshold ? 0 : settings.defaultShippingFee;
  const grandTotal = subtotal + shippingFee;

  const remainingFreeShip = Math.max(0, settings.freeShippingThreshold - subtotal);
  const freeShipPct = Math.min(100, Math.round((subtotal / settings.freeShippingThreshold) * 100));

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-stone-200/90 bg-white px-6 py-14 text-center shadow-xs">
        <span className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <ShoppingBag size={28} />
        </span>
        <h2 className="text-xl font-extrabold text-stone-900">Giỏ hàng của bạn đang trống</h2>
        <p className="mt-2 text-sm text-stone-500">
          Hãy khám phá các sản phẩm Yến sào và Rong nho chính hãng Khánh Hòa từ Siêu thị DT.
        </p>
        <Link
          to="/?scroll=san-pham"
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 text-sm font-bold text-white transition-colors hover:bg-brand-700"
        >
          <span>Mua sắm ngay</span>
          <ArrowRight size={15} />
        </Link>
      </div>
    );
  }

  return (
    <div className="cart-page-wrap space-y-4">
      <nav className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
        <Link to="/" className="hover:text-brand-600 transition-colors">
          Trang chủ
        </Link>
        <span className="text-stone-300">/</span>
        <strong className="font-semibold text-stone-800">Giỏ hàng</strong>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-5 py-4 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-extrabold text-stone-900">
            Giỏ hàng của bạn ({items.length})
          </h1>
          <span className="text-xs font-medium text-stone-500">
            Tổng cộng {totalQty} sản phẩm đã chọn
          </span>
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700 transition-colors hover:bg-red-100"
          onClick={() => setConfirmAction({ type: 'clear_all' })}
        >
          <Trash2 size={14} /> Xóa tất cả
        </button>
      </div>

      {/* Free Shipping Progress Strip */}
      <div className="rounded-2xl border border-brand-200/80 bg-brand-50/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-brand-900">
          <span className="inline-flex items-center gap-2">
            <Truck size={16} className="shrink-0 text-brand-600" />
            {remainingFreeShip === 0 ? (
              <span>
                Đơn hàng đã đủ điều kiện <strong>Miễn phí giao hàng toàn quốc</strong>!
              </span>
            ) : (
              <span>
                Mua thêm <strong>{formatVND(remainingFreeShip)}</strong> để được{' '}
                <strong>Miễn phí vận chuyển</strong>
              </span>
            )}
          </span>
          <span className="font-mono font-bold text-brand-700">{freeShipPct}%</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-200/70">
          <div
            className="h-full rounded-full bg-brand-600 transition-all duration-300"
            style={{ width: `${freeShipPct}%` }}
          />
        </div>
      </div>

      {/* 2-Column Cart Grid on Desktop / Stacked Cards on Mobile */}
      <div className="cart-grid">
        {/* Desktop Table */}
        <div className="card table-wrap cart-desktop-table rounded-2xl border border-stone-200/90 bg-white shadow-xs">
          <table className="data-table cart-table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th style={{ textAlign: 'right', width: 115 }}>Đơn giá</th>
                <th style={{ textAlign: 'center', width: 116 }}>Số lượng</th>
                <th style={{ textAlign: 'right', width: 122 }}>Thành tiền</th>
                <th style={{ textAlign: 'center', width: 52 }} aria-label="Xóa" />
              </tr>
            </thead>
            <tbody>
              {items.map(({ sp, qc, so_luong, image, finalPrice, originalPrice, discountPercent }) => {
                const itemLabel = `${sp.ten_san_pham} (${qc.ten_quy_cach})`;
                const itemUrl = `/san-pham/${sp.ma_danh_muc}/${sp.ma_san_pham}?qc=${qc.ma_quy_cach}`;
                return (
                <tr key={qc.ma_quy_cach}>
                  <td>
                    <div className="cart-d-product">
                      <Link to={itemUrl} className="cart-d-thumb">
                        <img src={image} alt={itemLabel} onError={handleImageError} />
                        {discountPercent > 0 && (
                          <span className="cart-m-discount">-{discountPercent}%</span>
                        )}
                      </Link>
                      <div className="cart-d-info">
                        <Link to={itemUrl} className="cart-d-name">
                          {sp.ten_san_pham}
                        </Link>
                        <div className="cart-d-spec">
                          {qc.ten_quy_cach} · SKU: {qc.sku}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div className="cart-d-price">{formatVND(finalPrice)}</div>
                    {discountPercent > 0 && (
                      <div className="cart-d-old-price">
                        <del>{formatVND(originalPrice)}</del>
                      </div>
                    )}
                  </td>
                  <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                    <div className="cart-qty-control">
                      <button
                        type="button"
                        className="cart-qty-btn"
                        onClick={() => handleDecreaseQty(qc.ma_quy_cach, itemLabel, so_luong)}
                        aria-label="Giảm số lượng"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="cart-qty-val">{so_luong}</span>
                      <button
                        type="button"
                        className="cart-qty-btn"
                        onClick={() => updateCartQty(qc.ma_quy_cach, so_luong + 1)}
                        aria-label="Tăng số lượng"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <strong className="cart-d-line-total">
                      {formatVND(finalPrice * so_luong)}
                    </strong>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      type="button"
                      className="cart-m-remove"
                      onClick={() =>
                        setConfirmAction({
                          type: 'remove_item',
                          variantId: qc.ma_quy_cach,
                          productName: itemLabel,
                        })
                      }
                      aria-label={`Xóa ${itemLabel}`}
                      title="Xóa sản phẩm"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Mobile Item Cards */}
        <div className="cart-mobile-list">
          {items.map(({ sp, qc, so_luong, image, finalPrice, originalPrice, discountPercent }) => {
            const itemLabel = `${sp.ten_san_pham} (${qc.ten_quy_cach})`;
            const itemUrl = `/san-pham/${sp.ma_danh_muc}/${sp.ma_san_pham}?qc=${qc.ma_quy_cach}`;
            return (
            <article key={qc.ma_quy_cach} className="card cart-m-card">
              <Link to={itemUrl} className="cart-m-thumb">
                <img src={image} alt={itemLabel} onError={handleImageError} />
                {discountPercent > 0 && (
                  <span className="cart-m-discount">-{discountPercent}%</span>
                )}
              </Link>

              <div className="cart-m-body">
                <div className="cart-m-top">
                  <Link to={itemUrl} className="cart-m-name">
                    {sp.ten_san_pham}
                  </Link>
                  <button
                    type="button"
                    className="cart-m-remove"
                    onClick={() =>
                      setConfirmAction({
                        type: 'remove_item',
                        variantId: qc.ma_quy_cach,
                        productName: itemLabel,
                      })
                    }
                    aria-label={`Xóa ${itemLabel}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="cart-m-spec">{qc.ten_quy_cach}</div>

                <div className="cart-m-unit-price">
                  <span>{formatVND(finalPrice)}</span>
                  {discountPercent > 0 && <del>{formatVND(originalPrice)}</del>}
                </div>

                <div className="cart-m-bottom">
                  <div className="cart-qty-control">
                    <button
                      type="button"
                      className="cart-qty-btn"
                      onClick={() => handleDecreaseQty(qc.ma_quy_cach, itemLabel, so_luong)}
                      aria-label="Giảm số lượng"
                    >
                      <Minus size={14} />
                    </button>
                    <span className="cart-qty-val">{so_luong}</span>
                    <button
                      type="button"
                      className="cart-qty-btn"
                      onClick={() => updateCartQty(qc.ma_quy_cach, so_luong + 1)}
                      aria-label="Tăng số lượng"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  <strong className="cart-m-line-total">
                    {formatVND(finalPrice * so_luong)}
                  </strong>
                </div>
              </div>
            </article>
            );
          })}
        </div>

        {/* Order Summary */}
        <div className="card cart-summary-card rounded-2xl border border-stone-200/90 bg-white shadow-xs">
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Tóm tắt đơn hàng</h3>
          <div className="cart-summary-row">
            <span>Tạm tính ({totalQty} sản phẩm)</span>
            <strong>{formatVND(subtotal)}</strong>
          </div>
          <div className="cart-summary-row cart-summary-divider">
            <span>Phí vận chuyển</span>
            <strong style={{ color: shippingFee === 0 ? 'var(--brand-primary)' : undefined }}>
              {shippingFee === 0 ? 'Miễn phí' : formatVND(shippingFee)}
            </strong>
          </div>
          <div className="cart-summary-row cart-summary-total">
            <strong>Tổng cộng</strong>
            <strong style={{ color: '#dc2626' }}>{formatVND(grandTotal)}</strong>
          </div>
          <Link to="/thanh-toan" className="btn btn-primary cart-desktop-checkout-btn" style={{ width: '100%', marginTop: 6 }}>
            TIẾN HÀNH THANH TOÁN →
          </Link>
          <Link to="/?scroll=san-pham" className="btn btn-outline" style={{ width: '100%' }}>
            TIẾP TỤC MUA SẮM
          </Link>
        </div>
      </div>

      {/* Mobile Sticky Bottom Checkout Bar */}
      <div className="cart-mobile-sticky-bar">
        <div className="cart-mobile-sticky-total">
          <span>Tổng cộng ({totalQty} SP)</span>
          <strong>{formatVND(grandTotal)}</strong>
        </div>
        <Link to="/thanh-toan" className="btn btn-primary cart-mobile-sticky-btn">
          Thanh toán →
        </Link>
      </div>

      {/* Confirmation Dialog for Delete / Quantity to 0 */}
      {confirmAction &&
        createPortal(
          <div
            className="dt-confirm-backdrop"
            onClick={() => setConfirmAction(null)}
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận xóa khỏi giỏ hàng"
          >
            <div className="dt-confirm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="dt-confirm-icon">
                <AlertTriangle size={22} />
              </div>
              <h3 className="dt-confirm-title">
                {confirmAction.type === 'clear_all'
                  ? 'Xóa toàn bộ giỏ hàng?'
                  : 'Xóa sản phẩm khỏi giỏ hàng?'}
              </h3>
              <p className="dt-confirm-desc">
                {confirmAction.type === 'clear_all' ? (
                  <>
                    Bạn có chắc chắn muốn xóa tất cả <strong>{items.length} sản phẩm</strong> trong giỏ hàng không?
                  </>
                ) : (
                  <>
                    Bạn có chắc chắn muốn xóa <strong>{confirmAction.productName}</strong> khỏi giỏ hàng không?
                  </>
                )}
              </p>
              <div className="dt-confirm-actions">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setConfirmAction(null)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn dt-confirm-danger-btn"
                  onClick={handleConfirmDelete}
                >
                  {confirmAction.type === 'clear_all' ? 'Xóa tất cả' : 'Xóa sản phẩm'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const { db, cart, currentCustomer, settings, placeOrder, showToast } = useStore();
  const navigate = useNavigate();

  const [tenNguoiNhan, setTenNguoiNhan] = useState(currentCustomer?.ho_ten ?? '');
  const [sdtNhan, setSdtNhan] = useState(currentCustomer?.so_dien_thoai ?? '');
  const [emailHoaDon, setEmailHoaDon] = useState(currentCustomer?.email ?? '');
  const [diaChiGiao, setDiaChiGiao] = useState(currentCustomer?.dia_chi ?? '');
  const [ghiChu, setGhiChu] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [placedOrderInfo, setPlacedOrderInfo] = useState<{
    code: string;
    total: number;
    recipient: string;
    phone: string;
  } | null>(null);

  const items = useMemo(
    () =>
      cart
        .map((c) => {
          const qc = db.quy_cach.find((q) => q.ma_quy_cach === c.ma_quy_cach);
          if (!qc) return null;
          const sp = db.san_pham.find((p) => p.ma_san_pham === qc.ma_san_pham);
          if (!sp) return null;
          return {
            sp,
            qc,
            so_luong: c.so_luong,
            ...getEffectiveVariantPrice(db, qc.ma_quy_cach, qc.gia_ban),
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null),
    [cart, db]
  );

  const totalQty = items.reduce((s, i) => s + i.so_luong, 0);
  const originalSubtotal = items.reduce((s, i) => s + i.originalPrice * i.so_luong, 0);
  const subtotal = items.reduce((s, i) => s + i.finalPrice * i.so_luong, 0);
  const totalSavings = Math.max(0, originalSubtotal - subtotal);
  const shippingFee =
    subtotal === 0 || subtotal >= settings.freeShippingThreshold ? 0 : settings.defaultShippingFee;
  const vouchers = useCheckoutVouchers(JSON.stringify(cart), subtotal);
  const quote = vouchers.quote;
  const grandTotal = quote?.tong_tien ?? (subtotal + shippingFee);
  const freeShipping = shippingFee === (quote?.giam_van_chuyen ?? 0);
  const remainingForFreeShip = Math.max(0, settings.freeShippingThreshold - subtotal);

  const quickNotes = ['Giao giờ hành chính', 'Gọi trước khi giao', 'Xuất hóa đơn VAT'];

  const appendQuickNote = (note: string) => {
    setGhiChu((prev) => {
      const trimmed = prev.trim();
      if (trimmed.toLowerCase().includes(note.toLowerCase())) return prev;
      return trimmed ? `${trimmed}, ${note}` : note;
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(`Đã sao chép mã đơn hàng ${code}`);
  };

  if (placedOrderInfo) {
    return (
      <div className="co-page">
        <div className="co-stepper" aria-label="Tiến trình đặt hàng">
          <div className="co-step is-done">
            <span className="co-step-circle"><Check size={14} strokeWidth={3} /></span>
            <span>Giỏ hàng</span>
          </div>
          <span className="co-step-line is-done" />
          <div className="co-step is-done">
            <span className="co-step-circle"><Check size={14} strokeWidth={3} /></span>
            <span>Thanh toán</span>
          </div>
          <span className="co-step-line is-done" />
          <div className="co-step is-active">
            <span className="co-step-circle">3</span>
            <span>Hoàn tất</span>
          </div>
        </div>

        <div className="card co-success-card">
          <div className="co-success-icon">
            <CheckCircle2 size={36} />
          </div>
          <h2>Đặt hàng thành công!</h2>
          <p className="co-success-sub">
            Cảm ơn <strong>{placedOrderInfo.recipient}</strong> đã tin tưởng sản phẩm của DT FOOD.
            Đơn hàng của bạn đang ở trạng thái <strong>Chờ xác nhận</strong>.
          </p>

          <div className="co-success-code-box">
            <div>
              <span className="co-success-code-label">Mã tra cứu đơn hàng</span>
              <strong className="co-success-code-val">{placedOrderInfo.code}</strong>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => handleCopyCode(placedOrderInfo.code)}
            >
              <Copy size={14} /> Sao chép
            </button>
          </div>

          <div className="co-success-meta">
            <div>
              <span>Số điện thoại nhận hàng</span>
              <strong>{placedOrderInfo.phone}</strong>
            </div>
            <div>
              <span>Phương thức thanh toán</span>
              <strong>Thanh toán khi nhận hàng (COD)</strong>
            </div>
            <div>
              <span>Tổng thanh toán</span>
              <strong style={{ color: '#dc2626' }}>{formatVND(placedOrderInfo.total)}</strong>
            </div>
          </div>

          <div className="co-success-actions">
            <Link to={`/tra-cuu-don-hang?code=${placedOrderInfo.code}`} className="btn btn-primary">
              Tra cứu đơn hàng <ArrowRight size={15} />
            </Link>
            <Link to="/" className="btn btn-outline">
              Tiếp tục mua sắm
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="card co-empty-card">
        <div className="co-empty-icon">
          <ShoppingBag size={30} />
        </div>
        <h3>Giỏ hàng của bạn đang trống</h3>
        <p>Hãy chọn sản phẩm Yến sào hoặc Rong nho Khánh Hòa trước khi tiến hành thanh toán.</p>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/?scroll=san-pham')}>
          Khám phá sản phẩm
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const noteParts = [
      ghiChu.trim(),
      emailHoaDon.trim() ? `[Email: ${emailHoaDon.trim()}]` : '',
    ].filter(Boolean);
    if (submitting || vouchers.blocked) return;
    setSubmitting(true);
    const res = await placeOrder({
      ten_nguoi_nhan: tenNguoiNhan,
      so_dien_thoai_nhan: sdtNhan,
      dia_chi_giao: diaChiGiao,
      voucher_ids: quote?.voucher_ids ?? [],
      ghi_chu: noteParts.join(' '),
    });
    setSubmitting(false);
    if (!res.ok || !res.order) {
      setError(res.error ?? 'Không thể đặt hàng');
      return;
    }
    setPlacedOrderInfo({
      code: res.order?.ma_tra_cuu ?? '',
      total: res.order.tong_tien,
      recipient: tenNguoiNhan.trim(),
      phone: sdtNhan.trim(),
    });
  };

  return (
    <div className="co-page">
      {/* Header + 3-Step Checkout Progress */}
      <div className="co-header">
        <div>
          <nav className="breadcrumb" style={{ paddingBottom: 4 }}>
            <Link to="/">Trang chủ</Link>
            <span>/</span>
            <Link to="/gio-hang">Giỏ hàng</Link>
            <span>/</span>
            <strong>Thanh toán</strong>
          </nav>
          <h1 className="co-title">Thanh toán đơn hàng</h1>
        </div>

        <div className="co-stepper" aria-label="Tiến trình đặt hàng">
          <Link to="/gio-hang" className="co-step is-done">
            <span className="co-step-circle"><Check size={14} strokeWidth={3} /></span>
            <span>Giỏ hàng</span>
          </Link>
          <span className="co-step-line is-done" />
          <div className="co-step is-active">
            <span className="co-step-circle">2</span>
            <span>Thanh toán</span>
          </div>
          <span className="co-step-line" />
          <div className="co-step">
            <span className="co-step-circle">3</span>
            <span>Hoàn tất</span>
          </div>
        </div>
      </div>

      <form id="checkout-form" onSubmit={handleSubmit} className="co-grid">
        {/* Left Column: Shipping Info & Payment Method */}
        <div className="co-main-col">
          {!currentCustomer && (
            <div className="co-login-nudge">
              <div className="co-login-nudge-text">
                <User size={16} />
                <span>
                  Đã có tài khoản? <strong>Đăng nhập SĐT / OTP</strong> để tự động điền thông tin và theo dõi lịch sử đơn hàng.
                </span>
              </div>
              <Link to="/dang-nhap" className="btn btn-outline btn-sm">
                Đăng nhập
              </Link>
            </div>
          )}

          {/* Section 1: Delivery Info */}
          <section className="card co-section-card">
            <div className="co-section-head">
              <span className="co-section-num">1</span>
              <div>
                <h3>Thông tin người nhận &amp; địa chỉ giao hàng</h3>
                <p>DT FOOD sẽ liên hệ xác nhận đơn trước khi bàn giao cho đơn vị vận chuyển</p>
              </div>
            </div>

            {error && (
              <div className="co-error-alert" role="alert">
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label co-label">
                <User size={14} /> Họ và tên người nhận *
              </label>
              <input
                className="form-input"
                required
                value={tenNguoiNhan}
                onChange={(e) => setTenNguoiNhan(e.target.value)}
                placeholder="VD: Nguyễn Minh Anh"
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label co-label">
                  <Phone size={14} /> Số điện thoại (10 số) *
                </label>
                <input
                  className="form-input"
                  required
                  inputMode="numeric"
                  maxLength={10}
                  value={sdtNhan}
                  onChange={(e) => setSdtNhan(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="0908111222"
                />
              </div>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label co-label">
                  <Mail size={14} /> Email nhận hóa đơn (tùy chọn)
                </label>
                <input
                  type="email"
                  className="form-input"
                  value={emailHoaDon}
                  onChange={(e) => setEmailHoaDon(e.target.value)}
                  placeholder="khachhang@example.com"
                />
              </div>
            </div>

            <CheckoutAddress
              key={currentCustomer?.ma_khach_hang ?? 'guest'}
              profile={currentCustomer?.dia_chi ?? ''}
              onChange={setDiaChiGiao}
            />

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label co-label">
                <FileText size={14} /> Ghi chú giao hàng
              </label>
              <textarea
                className="form-textarea"
                rows={3}
                value={ghiChu}
                onChange={(e) => setGhiChu(e.target.value)}
                placeholder="Giao giờ hành chính, gọi trước 15 phút, thông tin xuất hóa đơn VAT..."
              />
              <div className="co-note-chips">
                {quickNotes.map((note) => (
                  <button
                    key={note}
                    type="button"
                    className="co-note-chip"
                    onClick={() => appendQuickNote(note)}
                  >
                    + {note}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Section 2: Payment Method */}
          <section className="card co-section-card">
            <div className="co-section-head">
              <span className="co-section-num">2</span>
              <div>
                <h3>Phương thức thanh toán</h3>
                <p>Thanh toán tiền mặt trực tiếp khi nhận và kiểm tra hàng</p>
              </div>
            </div>

            <div className="co-pay-list" role="radiogroup" aria-label="Phương thức thanh toán">
              <label className="co-pay-option is-selected">
                <input type="radio" name="pay" checked readOnly />
                <span className="co-pay-icon">
                  <Truck size={19} />
                </span>
                <span className="co-pay-body">
                  <span className="co-pay-title-row">
                    <strong>Thanh toán khi nhận hàng (COD)</strong>
                    <span className="co-pay-tag">Mặc định</span>
                  </span>
                  <span className="co-pay-desc">
                    Kiểm tra nguyên vẹn hộp quà &amp; sản phẩm trước khi thanh toán tiền mặt cho shipper.
                  </span>
                </span>
              </label>
            </div>
          </section>
        </div>

        {/* Right Sticky Column: Order Summary */}
        <aside className="co-summary-col">
          <div className="card co-summary-card">
            <div className="co-summary-head">
              <h3>Đơn hàng ({totalQty} sản phẩm)</h3>
              <Link to="/gio-hang" className="co-edit-cart-link">
                Sửa giỏ hàng
              </Link>
            </div>

            {/* Free shipping indicator */}
            <div className={`co-ship-banner ${freeShipping ? 'is-free' : ''}`}>
              <Truck size={15} />
              <span>
                {freeShipping
                  ? 'Chúc mừng! Đơn hàng được miễn phí vận chuyển toàn quốc.'
                  : `Mua thêm ${formatVND(remainingForFreeShip)} để được miễn phí vận chuyển.`}
              </span>
            </div>

            {/* Product List with Thumbnails */}
            <div className="co-item-list">
              {items.map(({ sp, qc, so_luong, originalPrice, finalPrice, discountPercent }) => (
                <div key={qc.ma_quy_cach} className="co-item-row">
                  <div className="co-item-thumb-wrap">
                    <img
                      src={getVariantPrimaryImage(db, qc.ma_quy_cach)}
                      alt={sp.ten_san_pham}
                      onError={handleImageError}
                      className="co-item-thumb"
                    />
                    <span className="co-item-qty-badge">{so_luong}</span>
                  </div>
                  <div className="co-item-info">
                    <strong className="co-item-name">{sp.ten_san_pham}</strong>
                    <span className="co-item-variant">
                      {qc.ten_quy_cach}
                      {discountPercent > 0 ? ` · -${discountPercent}%` : ''}
                    </span>
                  </div>
                  <div className="co-item-price">
                    <strong>{formatVND(finalPrice * so_luong)}</strong>
                    {originalPrice > finalPrice && (
                      <span className="co-item-price-old">
                        {formatVND(originalPrice * so_luong)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <CheckoutVouchers state={vouchers} submitting={submitting} />

            {/* Cost Breakdown */}
            <div className="co-totals">
              <div className="co-total-row">
                <span>Tạm tính ({totalQty} sản phẩm)</span>
                <strong>{formatVND(originalSubtotal)}</strong>
              </div>
              {totalSavings > 0 && (
                <div className="co-total-row is-saving">
                  <span>Tiết kiệm khuyến mãi</span>
                  <strong>−{formatVND(totalSavings)}</strong>
                </div>
              )}
              <div className="co-total-row">
                <span>Phí vận chuyển</span>
                <strong style={{ color: shippingFee === 0 ? '#006837' : undefined }}>
                  {shippingFee === 0 ? 'Miễn phí' : formatVND(shippingFee)}
                </strong>
              </div>
              {!!quote?.giam_tien_hang && <div className="co-total-row is-saving">
                <span>Voucher tiền hàng</span><strong>−{formatVND(quote.giam_tien_hang)}</strong>
              </div>}
              {!!quote?.giam_van_chuyen && <div className="co-total-row is-saving">
                <span>Voucher vận chuyển</span><strong>−{formatVND(quote.giam_van_chuyen)}</strong>
              </div>}
              <div className="co-grand-row">
                <div>
                  <strong>Tổng thanh toán</strong>
                  <span>Đã bao gồm VAT (nếu có)</span>
                </div>
                <strong className="co-grand-price">{formatVND(grandTotal)}</strong>
              </div>
            </div>

            <button type="submit" disabled={submitting || vouchers.blocked} className="btn btn-primary co-submit-btn">
              <Lock size={15} />
              <span>XÁC NHẬN ĐẶT HÀNG · {formatVND(grandTotal)}</span>
            </button>

            <div className="co-trust-list">
              <span>
                <ShieldCheck size={14} /> Sản phẩm chính hãng DT FOOD Khánh Hòa
              </span>
              <span>
                <CheckCircle2 size={14} /> Kiểm tra hàng nguyên vẹn trước khi nhận
              </span>
              <span>
                <Phone size={14} /> Hotline hỗ trợ: <strong>{settings.hotline}</strong>
              </span>
            </div>
          </div>
        </aside>
      </form>

      {/* Mobile Fixed Bottom Checkout Bar */}
      <div className="co-mobile-bar">
        <div className="co-mobile-bar-total">
          <span>Tổng thanh toán</span>
          <strong>{formatVND(grandTotal)}</strong>
        </div>
        <button type="submit" disabled={submitting || vouchers.blocked} form="checkout-form" className="btn btn-primary co-mobile-bar-btn">
          Đặt hàng ngay
        </button>
      </div>
    </div>
  );
};

export const OrderLookupPage: React.FC = () => {
  const { lookupOrder } = useStore();
  const [params] = useSearchParams();
  const [keyword, setKeyword] = useState(params.get('code') ?? '');
  const [phone, setPhone] = useState('');
  const [result, setResult] = useState<import('../services/api').OrderDetail | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const matches = result ? [result] : [];

  async function findOrder(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setResult(null);
    const response = await lookupOrder(keyword.trim().toUpperCase(), phone.trim());
    setPending(false);
    if (response.ok && response.order) setResult(response.order);
    else setError(response.error ?? 'Không tìm thấy đơn hàng.');
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="rounded-2xl border border-stone-200/90 bg-white p-6 sm:p-7 shadow-xs">
        <span className="inline-flex items-center rounded-lg bg-brand-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-brand-700">
          Theo dõi vận đơn trực tuyến
        </span>
        <h1 className="mt-2 text-xl sm:text-2xl font-extrabold text-stone-900">
          Tra cứu trạng thái đơn hàng
        </h1>
        <p className="mt-1 text-sm text-stone-500">
          Nhập mã tra cứu và số điện thoại người nhận để xem đơn hàng.
        </p>
        <form onSubmit={findOrder} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input required aria-label="Mã tra cứu" placeholder="Mã tra cứu" value={keyword}
            onChange={e => setKeyword(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-stone-300 px-4 text-sm" />
          <input required type="tel" pattern="0[0-9]{9}" aria-label="Số điện thoại nhận hàng"
            placeholder="SĐT nhận hàng" value={phone} onChange={e => setPhone(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-xl border border-stone-300 px-4 text-sm" />
          <button type="submit" disabled={pending} className="btn btn-primary">
            {pending ? 'Đang tra cứu…' : 'Tra cứu ngay'}
          </button>
        </form>
        {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
      </div>

      {matches.map((order) => {
        const items = order.chi_tiet;
        const meta = ORDER_STATUS_META[order.trang_thai];
        return (
          <div
            key={order.ma_don_hang}
            className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Đơn hàng #{order.ma_don_hang}
                </div>
                <strong className="mt-0.5 block font-mono text-base sm:text-lg font-extrabold text-stone-900">
                  {order.ma_tra_cuu}
                </strong>
                <div className="mt-0.5 text-xs text-stone-500">
                  Ngày đặt: {formatDateTime(order.ngay_dat)}
                </div>
              </div>
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-xs font-bold"
                style={{ background: meta.bg, color: meta.color }}
              >
                {meta.label}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200/80 bg-stone-50/70 p-4 text-sm sm:grid-cols-2">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Người nhận
                </span>
                <div className="mt-0.5 font-bold text-stone-900">
                  {order.ten_nguoi_nhan} — <span className="font-mono">{order.so_dien_thoai_nhan}</span>
                </div>
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Địa chỉ giao hàng
                </span>
                <div className="mt-0.5 text-stone-700">{order.dia_chi_giao}</div>
              </div>
              {order.thu_cod_luc && (
                <div className="text-xs font-semibold text-brand-700 sm:col-span-2">
                  Đã thu COD lúc: {formatDateTime(order.thu_cod_luc)}
                </div>
              )}
              {order.giao_that_bai_luc && (
                <div className="text-xs font-semibold text-amber-800 sm:col-span-2">
                  Giao thất bại lúc: {formatDateTime(order.giao_that_bai_luc)}
                  {order.ly_do_giao_that_bai ? ` — ${order.ly_do_giao_that_bai}` : ''}
                </div>
              )}
              {order.hoan_kho_luc && (
                <div className="text-xs text-stone-500 sm:col-span-2">
                  Hoàn kho lúc: {formatDateTime(order.hoan_kho_luc)}
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200/90">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-stone-200 bg-stone-50 text-xs font-bold uppercase tracking-wider text-stone-500">
                    <th className="px-4 py-3">Sản phẩm &amp; Quy cách lúc đặt</th>
                    <th className="px-4 py-3 text-right">Đơn giá</th>
                    <th className="px-4 py-3 text-center">SL</th>
                    <th className="px-4 py-3 text-right">Thành tiền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {items.map((it) => (
                    <tr key={`${it.ma_don_hang}-${it.ma_quy_cach}`}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-stone-900">{it.ten_san_pham_luc_dat}</div>
                        <div className="text-xs text-stone-500">
                          Quy cách: {it.ten_quy_cach_luc_dat}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-stone-700">
                        {formatVND(it.don_gia_luc_dat)}
                      </td>
                      <td className="px-4 py-3 text-center font-semibold">{it.so_luong}</td>
                      <td className="px-4 py-3 text-right font-extrabold text-stone-900">
                        {formatVND(it.don_gia_luc_dat * it.so_luong)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1 border-t border-stone-100 pt-3 text-sm text-stone-600">
              <span>Tạm tính: <strong className="text-stone-900">{formatVND(order.tien_hang)}</strong></span>
              <span>•</span>
              <span>
                Phí vận chuyển:{' '}
                <strong className="text-stone-900">
                  {order.phi_giao_hang === 0 ? 'Miễn phí' : formatVND(order.phi_giao_hang)}
                </strong>
              </span>
              {order.vouchers?.map((v) => (
                <React.Fragment key={v.ma_voucher}>
                  <span>•</span>
                  <span>
                    {getVoucherLabel(v)}:{' '}
                    <strong className="text-emerald-700">−{formatVND(v.so_tien_giam)}</strong>
                  </span>
                </React.Fragment>
              ))}
              <span>•</span>
              <span>
                Tổng thanh toán:{' '}
                <strong className="text-base font-extrabold text-red-700">
                  {formatVND(order.tong_tien)}
                </strong>
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
