import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { Banner, CartItem, DanhMuc, KhuyenMai, SanPham, StockImportReceipt, TrangThaiDonHang } from '../types';
import { api, ApiError, type OrderDetail, type StoreSnapshot } from '../services/api';
import { isValidDatabaseSchema } from '../utils/format';

export interface VariantInput {
  ma_quy_cach?: number;
  sku: string;
  ten_quy_cach: string;
  thu_tu: number;
  gia_ban: number;
  so_luong_ton: number;
  hien_thi: 0 | 1;
  imageUrls: string[];
  promoIds?: number[];
}

type Result = {
  ok: boolean;
  error?: string;
  order?: OrderDetail;
  maSanPham?: number;
  receipt?: StockImportReceipt;
};
type Checkout = { voucher_ids?: number[]; ten_nguoi_nhan: string; so_dien_thoai_nhan: string; dia_chi_giao: string; ghi_chu?: string };
type ImportStock = {
  ma_phieu?: string;
  nha_cung_cap: string;
  ghi_chu?: string;
  items: { ma_quy_cach: number; so_luong_nhap: number; don_gia_nhap: number }[];
};

const CART_KEY = 'dt_web_cart_by_sku_v1';
function readCart(): Record<string, number> {
  try {
    const rows = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    return rows && typeof rows === 'object' ? rows : {};
  } catch {
    return {};
  }
}

async function loadStore() {
  const data = await api<StoreSnapshot>('store');
  if (!isValidDatabaseSchema(data.db)) throw new Error('Dữ liệu cửa hàng không hợp lệ.');
  return data;
}

function useStoreValue() {
  const [store, setStore] = useState<StoreSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');
  const [quantities, setQuantities] = useState(readCart);
  const [toast, showToast] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingOrder = useRef<{ fingerprint: string; key: string } | null>(null);
  const inFlight = useRef(false);

  // Serialize writes and refreshes so a slow response cannot replace newer session data.
  const enqueue = useCallback(<T,>(run: () => Promise<T>) => {
    const result = queue.current.then(run, run);
    queue.current = result;
    return result;
  }, []);

  const refresh = useCallback(() => enqueue(async () => {
    try {
      setStore(await loadStore());
      setLoadError('');
    } catch {
      setLoadError('Không tải được cửa hàng. Kiểm tra Laravel và MySQL rồi thử lại.');
    }
  }), [enqueue]);

  useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refresh]);
  useEffect(() => {
    if (!store?.session.currentAdminId) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && /^\/admin\/(don-hang|xac-nhan-don|tong-quan)/.test(location.pathname)) void refresh();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [refresh, store?.session.currentAdminId]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => showToast(''), 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(quantities)); } catch { /* In-memory cart still works. */ }
  }, [quantities]);

  if (!store) return { ready: false as const, refresh, loadError };
  const { db, session, settings, stockReceipts } = store;
  const currentAdmin = db.quan_tri_vien.find(a => a.ma_quan_tri_vien === session.currentAdminId) ?? null;
  const currentCustomer = db.khach_hang.find(c => c.ma_khach_hang === session.currentCustomerId) ?? null;

  const mutate = (operation: () => Promise<Result & Partial<StoreSnapshot>>, message?: string) =>
    enqueue(async (): Promise<Result> => {
      try {
        const result = await operation();
        if (result.db && result.session && result.settings && result.csrfToken && result.stockReceipts) {
          setStore(result as StoreSnapshot);
        } else {
          // Do not resubmit a successful order just because a later refresh failed.
          try { setStore(await loadStore()); } catch { setLoadError('Dữ liệu đã lưu. Vui lòng tải lại trang.'); }
        }
        if (message) showToast(message);
        return result;
      } catch (error) {
        const reason = error instanceof ApiError ? error.message : 'Không kết nối được máy chủ. Vui lòng thử lại.';
        if (error instanceof ApiError && [401, 409, 419, 422].includes(error.status)) {
          try { setStore(await loadStore()); } catch { setLoadError('Vui lòng tải lại trang.'); }
        }
        showToast(reason);
        return { ok: false, error: reason };
      }
    });

  const send = (action: string, payload: object = {}, message?: string) =>
    mutate(() => api<Result & StoreSnapshot>('store/action', 'POST', { action, payload }), message);

  // SKU codes are stable across seeders. Numeric ids must always come from this server.
  const cart: CartItem[] = db.quy_cach.flatMap(q => {
    const qty = quantities[q.sku];
    return q.hien_thi && Number.isSafeInteger(qty) && qty > 0 &&
      db.san_pham.some(p => p.ma_san_pham === q.ma_san_pham && p.hien_thi)
      ? [{ ma_quy_cach: q.ma_quy_cach, so_luong: qty }] : [];
  });
  function updateCartQty(id: number, qty: number, add = false) {
    const variant = db.quy_cach.find(q => q.ma_quy_cach === id);
    if (!variant || !Number.isInteger(qty)) return;
    const { sku, so_luong_ton } = variant;
    if (qty > 0 && (!variant.hien_thi || so_luong_ton <= 0)) {
      showToast('Quy cách này đã hết hàng hoặc đang ẩn.');
      return;
    }
    setQuantities(prev => {
      const next = { ...prev };
      if (qty <= 0) delete next[sku];
      else next[sku] = Math.min(so_luong_ton, qty + (add ? prev[sku] || 0 : 0));
      return next;
    });
    if (add) showToast('Đã thêm ' + variant.ten_quy_cach + ' vào giỏ hàng.');
  }

  async function placeOrder(details: Checkout): Promise<Result> {
    if (!cart.length || inFlight.current) return { ok: false, error: 'Vui lòng kiểm tra giỏ hàng.' };
    const payload = { ...details, cart };
    const fingerprint = JSON.stringify(payload);
    if (pendingOrder.current?.fingerprint !== fingerprint) {
      pendingOrder.current = { fingerprint, key: crypto.randomUUID() };
    }
    const key = pendingOrder.current.key;
    inFlight.current = true;
    try {
      const result = await mutate(() => api<Result>('don-hang', 'POST', payload, key));
      if (result.ok && result.order?.ma_tra_cuu) {
        setQuantities({});
        pendingOrder.current = null;
      }
      return result;
    } finally {
      inFlight.current = false;
    }
  }

  function savePromotion(input: Omit<KhuyenMai, 'ma_khuyen_mai'> & { ma_khuyen_mai?: number; variantIds?: number[] }) {
    const { ma_khuyen_mai: id, variantIds, ...fields } = input;
    return mutate(async () => {
      await api('admin/khuyen-mai' + (id ? '/' + id : ''), id ? 'PUT' : 'POST', {
        ...fields, quy_cach: variantIds,
      });
      return { ok: true };
    }, 'Đã lưu khuyến mãi.');
  }

  return {
    ready: true as const, db, loading: false, loadError, settings, toast, showToast, cart,
    currentAdmin, currentCustomer, stockReceipts, refresh, cartCount: cart.length,
    addToCart: (id: number, qty = 1) => updateCartQty(id, qty, true),
    updateCartQty,
    removeFromCart: (id: number) => updateCartQty(id, 0),
    clearCart: () => setQuantities({}),
    placeOrder,
    lookupOrder: (code: string, phone: string) =>
      mutate(() => api<Result>('don-hang/tra-cuu', 'POST', { code, phone })),
    updateOrderStatus: (id: number, status: TrangThaiDonHang, reason?: string, received = false) =>
      mutate(() => api<Result>('admin/don-hang/' + id + '/trang-thai', 'PATCH', {
        status, reason: status === 'giao_that_bai' ? reason?.trim() : undefined,
        da_nhan_du_hang_con_ban_duoc: received,
      }), 'Đã cập nhật trạng thái đơn hàng.'),
    requestOtp: (phone: string) => send('otp_request', { phone }),
    verifyOtp: (phone: string, code: string) => send('otp_verify', { phone, code }),
    adminLogin: (username: string, password: string) => send('admin_login', { username, password }),
    logoutAdmin: () => send('logout_admin'),
    logoutCustomer: () => send('logout_customer'),
    updateCustomerProfile: (data: { ho_ten: string; email: string; dia_chi: string }) => send('profile', data, 'Đã lưu hồ sơ.'),
    saveCategory: (data: Omit<DanhMuc, 'ma_danh_muc'> & { ma_danh_muc?: number }) => send('category_save', data, 'Đã lưu danh mục.'),
    deleteCategory: (id: number) => send('category_delete', { id }, 'Đã xóa danh mục.'),
    saveProduct: (product: Omit<SanPham, 'ma_san_pham'> & { ma_san_pham?: number }, variants: VariantInput[], promotionIds: number[], extraCategoryIds: number[] = []) =>
      send('product_save', { product, variants, promotionIds, extraCategoryIds }, 'Đã lưu sản phẩm.'),
    deleteProduct: (id: number) => send('product_delete', { id }, 'Đã xóa sản phẩm.'),
    toggleProductVisibility: (id: number) => send('product_toggle', { id }),
    updateVariantStock: (id: number, quantity: number) => send('stock_update', {
      id, quantity, so_luong_ton_hien_tai: db.quy_cach.find(q => q.ma_quy_cach === id)?.so_luong_ton,
    }, 'Đã cập nhật tồn kho.'),
    importVariantStock: (payload: ImportStock) => send('stock_import', payload, 'Đã nhập hàng vào kho.'),
    submitReview: (ma_san_pham: number, so_sao: number, binh_luan: string) => send('review', { ma_san_pham, so_sao, binh_luan }, 'Đã lưu đánh giá.'),
    deleteReview: (id: number) => send('review_delete', { id }, 'Đã xóa đánh giá.'),
    saveBanner: (data: Omit<Banner, 'ma_banner'> & { ma_banner?: number }) => send('banner_save', data, 'Đã lưu banner.'),
    deleteBanner: (id: number) => send('banner_delete', { id }),
    toggleBannerVisibility: (id: number) => send('banner_toggle', { id }),
    savePromotion,
    deletePromotion: (id: number) => send('promotion_delete', { id }, 'Đã xóa khuyến mãi.'),
    addAdminAccount: (username: string, password: string) => send('admin_add', { username, password }, 'Đã thêm quản trị viên.'),
    toggleAdminActive: (id: number) => send('admin_toggle', { id }),
  };
}

const StoreContext = createContext<Extract<ReturnType<typeof useStoreValue>, { ready: true }> | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const store = useStoreValue();
  if (!store.ready) return (
    <div className="p-10 text-center" role="status">
      {store.loadError || 'Đang tải cửa hàng…'}
      {store.loadError && <button className="btn btn-primary ml-4" onClick={() => void store.refresh()}>Thử lại</button>}
    </div>
  );
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('Thiếu StoreProvider.');
  return value;
}
