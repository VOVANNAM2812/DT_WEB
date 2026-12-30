import type React from 'react';
import {
  AnhQuyCach,
  Banner,
  ChiTietDonHang,
  DatabaseSchema,
  DonHang,
  DonHangVoucher,
  KhuyenMai,
  QuyCach,
  SanPham,
  TrangThaiDonHang,
} from '../types';

export function formatVND(amount: number): string {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value.split('-').reverse().join('/');
  const normalized = value.includes('T') ? value : value.replace(' ', 'T');
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export function formatNowSql(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function getFilterScrollOffset(): number {
  if (typeof window === 'undefined') return 84;
  const sidebar = document.querySelector<HTMLElement>('.dt-sidebar');
  if (sidebar) {
    const style = window.getComputedStyle(sidebar);
    if (style.display !== 'none') {
      const stickyTop = parseFloat(style.top);
      if (!Number.isNaN(stickyTop) && stickyTop > 0) {
        return stickyTop;
      }
    }
  }
  const header = document.querySelector<HTMLElement>('.dt-header');
  return (header?.getBoundingClientRect().height ?? 64) + 20;
}

export function isValidPhone10(phone: string): boolean {
  return /^[0-9]{10}$/.test(phone.trim());
}

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const ORDER_STATUS_META: Record<
  TrangThaiDonHang,
  { label: string; bg: string; color: string }
> = {
  cho_xac_nhan: { label: 'Chờ xác nhận', bg: '#fef3c7', color: '#92400e' },
  da_xac_nhan: { label: 'Đã xác nhận', bg: '#dbeafe', color: '#1e40af' },
  dang_giao: { label: 'Đang giao', bg: '#ede9fe', color: '#5b21b6' },
  hoan_tat: { label: 'Hoàn tất', bg: '#dcfce7', color: '#166534' },
  da_hoan_hang: { label: 'Đã hoàn hàng', bg: '#ede9fe', color: '#5b21b6' },
  giao_that_bai: { label: 'Giao thất bại', bg: '#ffedd5', color: '#c2410c' },
  da_huy: { label: 'Đã hủy', bg: '#fee2e2', color: '#991b1b' },
};

export const DEFAULT_PRODUCT_IMAGE = '/images/logo/logo-192.webp';
export const TRANSPARENT_IMAGE_DATA_URI =
  'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%221%22 height=%221%22/%3E';

export function resolveAssetUrl(path: string): string {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  const cleanPath = path.replace(/^\/+/, '').replace(/^\.\//, '');

  if (typeof document !== 'undefined') {
    const appBaseMeta = document
      .querySelector<HTMLMetaElement>('meta[name="app-base-url"]')
      ?.content?.trim();
    if (appBaseMeta) {
      const normalizedAppBase = appBaseMeta.endsWith('/') ? appBaseMeta : `${appBaseMeta}/`;
      return `${normalizedAppBase}${cleanPath}`;
    }
  }

  const envBase = import.meta.env.BASE_URL || '/';
  const normalizedEnvBase = envBase.endsWith('/') ? envBase : `${envBase}/`;
  const envBasePrefix = normalizedEnvBase.slice(1);
  const stripped =
    normalizedEnvBase !== '/' &&
      cleanPath.toLowerCase().startsWith(envBasePrefix.toLowerCase())
      ? cleanPath.slice(envBasePrefix.length)
      : cleanPath;

  if (typeof window !== 'undefined') {
    if (window.location.protocol === 'file:') {
      return `./${stripped}`;
    }

    const pathname = window.location.pathname || '/';
    const lowerPathname = pathname.toLowerCase();
    const lowerEnvBase = normalizedEnvBase.toLowerCase();
    const lowerEnvBaseNoSlash = lowerEnvBase.slice(0, -1);

    if (
      normalizedEnvBase !== '/' &&
      (lowerPathname.startsWith(lowerEnvBase) || lowerPathname === lowerEnvBaseNoSlash)
    ) {
      return `${normalizedEnvBase}${stripped}`;
    }

    if (window.location.hostname.endsWith('github.io')) {
      const firstSegment = pathname.split('/').filter(Boolean)[0];
      if (firstSegment) {
        return `/${firstSegment}/${stripped}`;
      }
      return `${normalizedEnvBase}${stripped}`;
    }

    if (normalizedEnvBase !== '/') {
      return `/${stripped}`;
    }
  }

  return `${normalizedEnvBase}${stripped}`;
}

/** Chuyển đường dẫn ảnh sản phẩm đầy đủ sang bản thumbnail 420px WebP nhẹ cho lưới thẻ/tìm kiếm. */
export function resolveProductThumbUrl(url: string): string {
  if (!url || /^(data:|blob:)/i.test(url)) return url;
  if (url.includes('/thumb/') || url.includes('/drive-catalog/')) return url;
  return url.replace(
    /(\/images\/products\/[^/?#]+)\/([^/?#]+\.webp)(\?[^#]*)?(#.*)?$/i,
    '$1/thumb/$2$3$4'
  );
}

export function handleImageError(e: React.SyntheticEvent<HTMLImageElement>): void {
  const img = e.currentTarget;
  const fullSrc = img.dataset.fullSrc?.trim();
  if (fullSrc && img.dataset.thumbFallbackApplied !== '1' && img.src !== fullSrc) {
    img.dataset.thumbFallbackApplied = '1';
    img.dataset.imgState = 'loading';
    img.src = fullSrc;
    return;
  }
  if (img.dataset.fallbackApplied === '1') return;
  img.dataset.fallbackApplied = '1';
  img.dataset.imgState = 'error';
  img.src = TRANSPARENT_IMAGE_DATA_URI;
}

export function getProductVariants(
  db: DatabaseSchema,
  maSanPham: number,
  onlyVisible = true
): QuyCach[] {
  return db.quy_cach
    .filter((q) => q.ma_san_pham === maSanPham && (!onlyVisible || q.hien_thi === 1))
    .slice()
    .sort((a, b) => a.thu_tu - b.thu_tu || a.ma_quy_cach - b.ma_quy_cach);
}

export function getDefaultVariant(
  db: DatabaseSchema,
  maSanPham: number,
  onlyVisible = true
): QuyCach | null {
  const list = getProductVariants(db, maSanPham, onlyVisible);
  if (list.length > 0) return list[0];
  if (onlyVisible) {
    const all = getProductVariants(db, maSanPham, false);
    return all[0] ?? null;
  }
  return null;
}

export function getVariantImages(db: DatabaseSchema, maQuyCach: number): AnhQuyCach[] {
  return db.anh_quy_cach
    .filter((a) => a.ma_quy_cach === maQuyCach)
    .slice()
    .sort((a, b) => a.thu_tu - b.thu_tu || a.ma_anh - b.ma_anh)
    .map((a) => ({ ...a, duong_dan_anh: resolveAssetUrl(a.duong_dan_anh) }));
}

export function getVariantPrimaryImage(db: DatabaseSchema, maQuyCach: number): string {
  const imgs = getVariantImages(db, maQuyCach);
  return imgs[0]?.duong_dan_anh || resolveAssetUrl(DEFAULT_PRODUCT_IMAGE);
}

export function getProductPrimaryImage(db: DatabaseSchema, maSanPham: number): string {
  const variants = getProductVariants(db, maSanPham, false);
  for (const v of variants) {
    const img = db.anh_quy_cach
      .filter((a) => a.ma_quy_cach === v.ma_quy_cach)
      .slice()
      .sort((a, b) => a.thu_tu - b.thu_tu || a.ma_anh - b.ma_anh)[0];
    if (img) return resolveAssetUrl(img.duong_dan_anh);
  }
  return resolveAssetUrl(DEFAULT_PRODUCT_IMAGE);
}

/** Chuẩn hóa chuỗi ngày/giờ sang định dạng SQL DATETIME (YYYY-MM-DD HH:mm:ss). */
export function normalizeSqlDateTime(value: string, isEnd = false): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return `${trimmed} ${isEnd ? '23:59:59' : '00:00:00'}`;
  }
  const normalized = trimmed.replace('T', ' ');
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(normalized)) {
    return `${normalized}:${isEnd ? '59' : '00'}`;
  }
  return normalized;
}

/** Chuyển chuỗi DATETIME / DATE sang timestamp ms (hỗ trợ cả định dạng cũ YYYY-MM-DD). */
export function parsePromotionDateTime(value: string, isEnd = false): number {
  const sql = normalizeSqlDateTime(value, isEnd);
  if (!sql) return Number.NaN;
  return new Date(sql.replace(' ', 'T')).getTime();
}

export function isPromotionActive(km: KhuyenMai, refDate = new Date()): boolean {
  const start = parsePromotionDateTime(km.ngay_bat_dau, false);
  const end = parsePromotionDateTime(km.ngay_ket_thuc, true);
  if (Number.isNaN(start) || Number.isNaN(end)) return false;
  const now = refDate.getTime();
  return start <= now && now <= end;
}

export function getVariantActivePromotions(db: DatabaseSchema, maQuyCach: number): KhuyenMai[] {
  const kmIds = new Set(
    db.quy_cach_khuyen_mai
      .filter((link) => link.ma_quy_cach === maQuyCach)
      .map((link) => link.ma_khuyen_mai)
  );
  return db.khuyen_mai.filter((km) => kmIds.has(km.ma_khuyen_mai) && isPromotionActive(km));
}

export function getVariantBestDiscount(db: DatabaseSchema, maQuyCach: number): KhuyenMai | null {
  const active = getVariantActivePromotions(db, maQuyCach);
  if (active.length === 0) return null;
  return active.reduce((best, cur) => (cur.phan_tram_giam > best.phan_tram_giam ? cur : best), active[0]);
}

export function getProductActivePromotions(db: DatabaseSchema, maSanPham: number): KhuyenMai[] {
  const variantIds = new Set(
    db.quy_cach.filter((qc) => qc.ma_san_pham === maSanPham).map((qc) => qc.ma_quy_cach)
  );
  const kmIds = new Set(
    db.quy_cach_khuyen_mai
      .filter((link) => variantIds.has(link.ma_quy_cach))
      .map((link) => link.ma_khuyen_mai)
  );
  return db.khuyen_mai.filter((km) => kmIds.has(km.ma_khuyen_mai) && isPromotionActive(km));
}

export function getProductBestDiscount(db: DatabaseSchema, maSanPham: number): KhuyenMai | null {
  const active = getProductActivePromotions(db, maSanPham);
  if (active.length === 0) return null;
  return active.reduce((best, cur) => (cur.phan_tram_giam > best.phan_tram_giam ? cur : best), active[0]);
}

export function getEffectiveVariantPrice(
  db: DatabaseSchema,
  maQuyCach: number,
  giaBan: number
): {
  originalPrice: number;
  finalPrice: number;
  discountPercent: number;
  promotion: KhuyenMai | null;
} {
  const promo = getVariantBestDiscount(db, maQuyCach);
  const sku = db.quy_cach.find((row) => row.ma_quy_cach === maQuyCach);
  if (sku?.gia_sau_giam != null) {
    return { originalPrice: giaBan, finalPrice: sku.gia_sau_giam, discountPercent: sku.phan_tram_giam ?? 0, promotion: promo };
  }
  if (!promo) {
    return {
      originalPrice: giaBan,
      finalPrice: giaBan,
      discountPercent: 0,
      promotion: null,
    };
  }
  const finalPrice = giaBan - Math.floor(giaBan * promo.phan_tram_giam / 100);
  return {
    originalPrice: giaBan,
    finalPrice,
    discountPercent: promo.phan_tram_giam,
    promotion: promo,
  };
}

export function getProductPriceSummary(
  db: DatabaseSchema,
  maSanPham: number,
  onlyVisible = true
): {
  minPrice: number;
  maxPrice: number;
  minFinalPrice: number;
  maxFinalPrice: number;
  discountPercent: number;
  promotion: KhuyenMai | null;
  totalStock: number;
  variantCount: number;
} {
  const variants = getProductVariants(db, maSanPham, onlyVisible);
  const promo = getProductBestDiscount(db, maSanPham);
  const discountPercent = promo?.phan_tram_giam ?? 0;
  if (variants.length === 0) {
    return {
      minPrice: 0,
      maxPrice: 0,
      minFinalPrice: 0,
      maxFinalPrice: 0,
      discountPercent,
      promotion: promo,
      totalStock: 0,
      variantCount: 0,
    };
  }
  const prices = variants.map((v) => v.gia_ban);
  const finalPrices = variants.map((v) => getEffectiveVariantPrice(db, v.ma_quy_cach, v.gia_ban).finalPrice);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minFinalPrice = Math.min(...finalPrices);
  const maxFinalPrice = Math.max(...finalPrices);
  const totalStock = variants.reduce((s, v) => s + v.so_luong_ton, 0);
  return {
    minPrice,
    maxPrice,
    minFinalPrice,
    maxFinalPrice,
    discountPercent,
    promotion: promo,
    totalStock,
    variantCount: variants.length,
  };
}

export function getOrderItems(db: DatabaseSchema, maDonHang: number): ChiTietDonHang[] {
  return db.chi_tiet_don_hang.filter((ct) => ct.ma_don_hang === maDonHang);
}

export function getOrderSubtotal(db: DatabaseSchema, maDonHang: number): number {
  return getOrderItems(db, maDonHang).reduce(
    (sum, item) => sum + item.don_gia_luc_dat * item.so_luong,
    0
  );
}

export function getVoucherLabel(voucher: DonHangVoucher): string {
  const group = voucher.nhom_voucher === 'van_chuyen' ? 'vận chuyển' : 'tiền hàng';
  return `Voucher ${group} (${voucher.ma_ap_dung_luc_dat})`;
}

// Doanh thu không gồm phí giao hàng nên chỉ trừ voucher tiền hàng.
function getOrderGoodsDiscount(order: DonHang): number {
  return (order.vouchers ?? [])
    .filter((voucher) => voucher.nhom_voucher === 'tien_hang')
    .reduce((sum, voucher) => sum + Number(voucher.so_tien_giam), 0);
}

export function getOrderRevenue(db: DatabaseSchema, order: DonHang): number {
  return getOrderSubtotal(db, order.ma_don_hang) - getOrderGoodsDiscount(order);
}

// Chia voucher tiền hàng theo tỷ lệ từng dòng. Dòng cuối nhận phần lẻ để tổng luôn khớp doanh thu đơn.
export function getOrderItemRevenues(
  db: DatabaseSchema,
  order: DonHang
): { item: ChiTietDonHang; revenue: number }[] {
  const items = getOrderItems(db, order.ma_don_hang);
  const subtotal = getOrderSubtotal(db, order.ma_don_hang);
  const discount = getOrderGoodsDiscount(order);
  let remaining = discount;
  return items.map((item, index) => {
    const gross = item.don_gia_luc_dat * item.so_luong;
    const share =
      index === items.length - 1 ? remaining : subtotal > 0 ? Math.floor((discount * gross) / subtotal) : 0;
    remaining -= share;
    return { item, revenue: gross - share };
  });
}

export function getOrderTotal(db: DatabaseSchema, order: DonHang): number {
  const discount = order.vouchers?.reduce((sum, item) => sum + Number(item.so_tien_giam), 0) ?? 0;
  return getOrderSubtotal(db, order.ma_don_hang) + order.phi_giao_hang - discount;
}

export function getProductRating(db: DatabaseSchema, maSanPham: number): { avg: number; count: number } {
  const reviews = db.danh_gia_san_pham.filter((r) => r.ma_san_pham === maSanPham);
  if (reviews.length === 0) return { avg: 0, count: 0 };
  const sum = reviews.reduce((acc, r) => acc + r.so_sao, 0);
  return { avg: Math.round((sum / reviews.length) * 10) / 10, count: reviews.length };
}

export function productBelongsToCategory(
  db: DatabaseSchema,
  product: SanPham,
  maDanhMuc: number
): boolean {
  if (product.ma_danh_muc === maDanhMuc) return true;
  return db.san_pham_danh_muc.some(
    (link) => link.ma_san_pham === product.ma_san_pham && link.ma_danh_muc === maDanhMuc
  );
}

export function getVisibleBanners(db: DatabaseSchema): Banner[] {
  return db.banner
    .filter((b) => b.hien_thi === 1)
    .slice()
    .sort((a, b) => a.thu_tu - b.thu_tu);
}

export function isValidDatabaseSchema(data: unknown): data is DatabaseSchema {
  if (!data || typeof data !== 'object') return false;
  const obj = data as Record<string, unknown>;
  const requiredTables: (keyof DatabaseSchema)[] = [
    'danh_muc',
    'san_pham',
    'quy_cach',
    'san_pham_danh_muc',
    'anh_quy_cach',
    'banner',
    'khuyen_mai',
    'quy_cach_khuyen_mai',
    'khach_hang',
    'danh_gia_san_pham',
    'xac_thuc_otp',
    'quan_tri_vien',
    'don_hang',
    'chi_tiet_don_hang',
  ];
  return requiredTables.every((key) => Array.isArray(obj[key]));
}

export function normalizeDatabaseImagePaths(data: DatabaseSchema): DatabaseSchema {
  const skuByVariantId = new Map<number, string>();
  for (const qc of data.quy_cach) {
    const skuFolder = qc.sku
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^[-_]+|[-_]+$/g, '');
    if (skuFolder) {
      skuByVariantId.set(qc.ma_quy_cach, skuFolder);
    }
  }

  let changed = false;
  const nextImages = data.anh_quy_cach.map((img) => {
    const raw = (img.duong_dan_anh || '').trim();
    if (!raw || /^(https?:|data:|blob:)/i.test(raw)) return img;
    const match = raw.match(/^\/?images\/products\/([^/]+)$/i);
    if (!match) return img;
    const skuFolder = skuByVariantId.get(img.ma_quy_cach);
    if (!skuFolder) return img;
    changed = true;
    return {
      ...img,
      duong_dan_anh: `/images/products/${skuFolder}/${match[1]}`,
    };
  });

  return changed ? { ...data, anh_quy_cach: nextImages } : data;
}
