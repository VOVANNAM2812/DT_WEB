import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  Banner,
  CartItem,
  DanhMuc,
  DatabaseSchema,
  KhuyenMai,
  SanPham,
  StockImportReceipt,
  StoreSettings,
  TrangThaiDonHang,
} from '../types';
import { api, ApiError, type OrderDetail, type StoreSnapshot } from '../services/api';
import { isValidDatabaseSchema } from '../utils/format';

const EMPTY_DB: DatabaseSchema = {
  san_pham_noi_bat: [],
  danh_muc: [],
  san_pham: [],
  quy_cach: [],
  san_pham_danh_muc: [],
  anh_quy_cach: [],
  banner: [],
  khuyen_mai: [],
  quy_cach_khuyen_mai: [],
  khach_hang: [],
  danh_gia_san_pham: [],
  xac_thuc_otp: [],
  quan_tri_vien: [],
  don_hang: [],
  chi_tiet_don_hang: [],
};

const DEFAULT_SETTINGS: StoreSettings = {
  otpEnabled: false,
  companyName: 'Siêu thị DT — DT FOOD Khánh Hòa',
  hotline: '0833 41 6868',
  salesPhone: '0833 41 6868',
  email: 'cskh@dtfood.vn',
  address: 'Nhà máy Yến sào Duy Trang, TP. Nha Trang, Khánh Hòa',
  freeShippingThreshold: 500000,
  defaultShippingFee: 30000,
};

const FOCUS_REFRESH_COOLDOWN_MS = 30_000;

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
const PUBLIC_CACHE_KEY = 'dt_web_public_catalog_v1';
const PUBLIC_CACHE_TTL_MS = 10 * 60 * 1000;

declare global {
  interface Window {
    __DT_STORE_PROMISE__?: Promise<StoreSnapshot | null>;
  }
}

function readCart(): Record<string, number> {
  try {
    const rows = JSON.parse(localStorage.getItem(CART_KEY) || '{}');
    return rows && typeof rows === 'object' ? rows : {};
  } catch {
    return {};
  }
}

function readPublicCache(): StoreSnapshot | null {
  try {
    const raw = localStorage.getItem(PUBLIC_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { savedAt?: number; db?: DatabaseSchema; settings?: StoreSettings };
    if (!parsed.savedAt || Date.now() - parsed.savedAt > PUBLIC_CACHE_TTL_MS) return null;
    if (!parsed.db || !isValidDatabaseSchema(parsed.db) || !parsed.settings) return null;
    return {
      db: parsed.db,
      settings: parsed.settings,
      session: { currentAdminId: null, currentCustomerId: null },
      stockReceipts: [],
      csrfToken: document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content || '',
    };
  } catch {
    return null;
  }
}

function writePublicCache(data: StoreSnapshot): void {
  // Chỉ cache danh mục công khai (không lưu đơn hàng, tài khoản admin/khách hàng hay phiên).
  if (data.session.currentAdminId) return;
  try {
    const publicDb: DatabaseSchema = {
      ...EMPTY_DB,
      san_pham_noi_bat: data.db.san_pham_noi_bat,
      danh_muc: data.db.danh_muc,
      san_pham: data.db.san_pham,
      quy_cach: data.db.quy_cach,
      san_pham_danh_muc: data.db.san_pham_danh_muc,
      anh_quy_cach: data.db.anh_quy_cach,
      banner: data.db.banner,
      khuyen_mai: data.db.khuyen_mai,
      quy_cach_khuyen_mai: data.db.quy_cach_khuyen_mai,
      danh_gia_san_pham: data.db.danh_gia_san_pham,
      khach_hang: data.db.khach_hang.map((c) => ({
        ma_khach_hang: c.ma_khach_hang,
        ho_ten: c.ho_ten,
        so_dien_thoai: '',
        email: null,
        dia_chi: null,
        xac_minh_so_dien_thoai_luc: null,
      })),
    };
    localStorage.setItem(
      PUBLIC_CACHE_KEY,
      JSON.stringify({ savedAt: Date.now(), db: publicDb, settings: data.settings })
    );
  } catch {
    /* Bỏ qua nếu trình duyệt chặn storage hoặc hết dung lượng. */
  }
}

async function loadStore(): Promise<StoreSnapshot> {
  if (typeof window !== 'undefined' && window.__DT_STORE_PROMISE__) {
    const prefetched = window.__DT_STORE_PROMISE__;
    delete window.__DT_STORE_PROMISE__;
    const data = await prefetched;
    if (data && isValidDatabaseSchema(data.db)) {
      const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
      if (data.csrfToken && token) token.content = data.csrfToken;
      writePublicCache(data);
      return data;
    }
  }
  const data = await api<StoreSnapshot>('store');
  if (!isValidDatabaseSchema(data.db)) throw new Error('Dữ liệu cửa hàng không hợp lệ.');
  writePublicCache(data);
  return data;
}

function readInlineBootstrap(): StoreSnapshot | null {
  if (typeof document === 'undefined') return null;
  const el = document.getElementById('dt-initial-store');
  if (!el?.textContent) return null;
  try {
    const parsed = JSON.parse(el.textContent) as StoreSnapshot;
    el.remove();
    if (!parsed || !isValidDatabaseSchema(parsed.db)) return null;
    const token = document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]');
    if (parsed.csrfToken && token) token.content = parsed.csrfToken;
    writePublicCache(parsed);
    return parsed;
  } catch {
    return null;
  }
}

function useStoreValue() {
  const initialBootstrap = useRef<StoreSnapshot | null | undefined>(undefined);
  if (initialBootstrap.current === undefined) {
    initialBootstrap.current = readInlineBootstrap();
  }
  const hasInlineBootstrap = initialBootstrap.current !== null;
  const [store, setStore] = useState<StoreSnapshot | null>(
    () => initialBootstrap.current ?? readPublicCache()
  );
  const [sessionSynced, setSessionSynced] = useState(hasInlineBootstrap);
  const [loadError, setLoadError] = useState('');
  const [quantities, setQuantities] = useState(readCart);
  const [toast, showToast] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pendingOrder = useRef<{ fingerprint: string; key: string } | null>(null);
  const inFlight = useRef(false);
  const lastFetchedAt = useRef(hasInlineBootstrap ? Date.now() : 0);

  // Serialize writes and refreshes so a slow response cannot replace newer session data.
  const enqueue = useCallback(<T,>(run: () => Promise<T>) => {
    const result = queue.current.then(run, run);
    queue.current = result;
    return result;
  }, []);

  const refresh = useCallback(() => enqueue(async () => {
    const attemptLoad = async () => {
      const next = await loadStore();
      lastFetchedAt.current = Date.now();
      setStore(next);
      setSessionSynced(true);
      setLoadError('');
    };
    try {
      await attemptLoad();
    } catch {
      // Tự thử lại 1 lần sau 1.2s khi mạng 3G chập chờn trước khi báo lỗi.
      await new Promise((r) => window.setTimeout(r, 1200));
      try {
        await attemptLoad();
      } catch {
        setSessionSynced(true);
        setLoadError((prev) => prev || 'Không tải được cửa hàng. Kiểm tra kết nối mạng rồi thử lại.');
      }
    }
  }), [enqueue]);

  useEffect(() => {
    if (!hasInlineBootstrap) {
      void refresh();
    }
    const onFocus = () => {
      if (Date.now() - lastFetchedAt.current >= FOCUS_REFRESH_COOLDOWN_MS) {
        void refresh();
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [hasInlineBootstrap, refresh]);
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

  const loading = !store && !loadError;
  const authLoading = !sessionSynced;
  const db = store?.db ?? EMPTY_DB;
  const session = store?.session ?? { currentAdminId: null, currentCustomerId: null };
  const settings = store?.settings ?? DEFAULT_SETTINGS;
  const stockReceipts = store?.stockReceipts ?? [];
  const currentAdmin = db.quan_tri_vien.find(a => a.ma_quan_tri_vien === session.currentAdminId) ?? null;
  const currentCustomer = db.khach_hang.find(c => c.ma_khach_hang === session.currentCustomerId) ?? null;

  const mutate = (operation: () => Promise<Result & Partial<StoreSnapshot>>, message?: string) =>
    enqueue(async (): Promise<Result> => {
      try {
        const result = await operation();
        if (result.db && result.session && result.settings && result.csrfToken && result.stockReceipts) {
          lastFetchedAt.current = Date.now();
          setStore(result as StoreSnapshot);
        } else {
          // Do not resubmit a successful order just because a later refresh failed.
          try {
            const next = await loadStore();
            lastFetchedAt.current = Date.now();
            setStore(next);
          } catch { setLoadError('Dữ liệu đã lưu. Vui lòng tải lại trang.'); }
        }
        if (message) showToast(message);
        return result;
      } catch (error) {
        const reason = error instanceof ApiError ? error.message : 'Không kết nối được máy chủ. Vui lòng thử lại.';
        if (error instanceof ApiError && [401, 409, 419, 422].includes(error.status)) {
          try {
            const next = await loadStore();
            lastFetchedAt.current = Date.now();
            setStore(next);
          } catch { setLoadError('Vui lòng tải lại trang.'); }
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
    db, loading, authLoading, loadError, settings, toast, showToast, cart,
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

const StoreContext = createContext<ReturnType<typeof useStoreValue> | null>(null);

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const store = useStoreValue();
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
};

export function useStore() {
  const value = useContext(StoreContext);
  if (!value) throw new Error('Thiếu StoreProvider.');
  return value;
}
