import React, { useMemo, useState } from 'react';
import '../../../css/admin.css';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  AlignLeft,
  AreaChart,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Eye,
  EyeOff,
  LineChart,
  ListOrdered,
  Lock,
  Package,
  PackagePlus,
  Percent,
  PieChart,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  AdminSortControl,
  compareValues,
  SortableTh,
  toggleSortState,
  type SortColumnOption,
  type SortDirection,
} from '../../components/admin/AdminUI';
import { TrangThaiDonHang } from '../../types';
import {
  formatDateTime,
  formatVND,
  getOrderItemRevenues,
  getOrderItems,
  getOrderRevenue,
  getOrderTotal,
  getProductBestDiscount,
  getProductPrimaryImage,
  handleImageError,
  isPromotionActive,
  ORDER_STATUS_META,
  resolveAssetUrl,
} from '../../utils/format';

export const AdminLoginPage: React.FC = () => {
  const { adminLogin } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from || '/admin/tong-quan';

  const [tenDangNhap, setTenDangNhap] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = await adminLogin(tenDangNhap, matKhau);
    if (!res.ok) {
      setError(res.error ?? 'Đăng nhập thất bại');
      return;
    }
    navigate(from, { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f7f5] p-4 sm:p-6">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-stone-200/90 bg-white shadow-sm">
        {/* Clean Light Mode Corporate Header */}
        <div className="border-b border-stone-200/80 bg-stone-50/70 px-6 py-5">
          <div className="flex items-center gap-3.5">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-brand-200/80 bg-brand-50/70 p-1.5">
              <img
                src={resolveAssetUrl('/images/logo/logo-128.webp')}
                alt="DT FOOD Admin"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                Cổng vận hành nội bộ
              </div>
              <h1 className="mt-0.5 text-lg font-extrabold tracking-tight text-stone-900">
                DT FOOD Admin
              </h1>
              <span className="text-xs text-stone-500">
                Quản trị sản phẩm, đơn hàng &amp; khuyến mãi
              </span>
            </div>
          </div>
        </div>

        <div className="p-6">
          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-700">
                Tên đăng nhập
              </label>
              <input
                type="text"
                required
                className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3.5 text-sm font-medium text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                value={tenDangNhap}
                onChange={(e) => setTenDangNhap(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-stone-700">Mật khẩu</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  className="h-11 w-full rounded-xl border border-stone-300 bg-white pl-3.5 pr-11 text-sm font-medium text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                  value={matKhau}
                  onChange={(e) => setMatKhau(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  title={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white transition-colors hover:bg-brand-700"
            >
              <Lock size={15} />
              <span>ĐĂNG NHẬP QUẢN TRỊ</span>
            </button>
          </form>

          <div className="mt-5 border-t border-stone-100 pt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-brand-600 hover:text-brand-700"
            >
              <ArrowLeft size={14} />
              <span>Quay lại cửa hàng khách hàng</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

const formatCompactVND = (amount: number): string => {
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `${val >= 10 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')}tr`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1_000)}k`;
  }
  return `${amount}đ`;
};

type TimeframeKey = 'all' | '7d' | '30d' | '90d' | 'this_month' | 'custom';
type ChartMetricKey = 'revenue' | 'orders';
type RevenueChartType = 'bar' | 'line' | 'area';
type StatusChartType = 'donut' | 'stacked' | 'hbar';
type CategoryChartType = 'hbar' | 'donut' | 'vbar';
type TopProductChartType = 'list' | 'vbar';
type OrderSortField = 'code' | 'customer' | 'date' | 'status' | 'total';

const CATEGORY_CHART_COLORS = [
  '#15803d',
  '#0284c7',
  '#d97706',
  '#7c3aed',
  '#0d9488',
  '#e11d48',
  '#4f46e5',
  '#65a30d',
];

function toDateInputStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatShortVNDate(isoDate: string): string {
  const parts = isoDate.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : isoDate;
}

function parseOrderDateKey(raw?: string): string {
  if (!raw) return '';
  return raw.slice(0, 10);
}

const DASHBOARD_ORDER_SORT_OPTIONS: SortColumnOption<OrderSortField>[] = [
  { key: 'date', label: 'Ngày đặt', type: 'date' },
  { key: 'code', label: 'Mã đơn', type: 'text' },
  { key: 'customer', label: 'Khách hàng', type: 'text' },
  { key: 'status', label: 'Trạng thái', type: 'text' },
  { key: 'total', label: 'Tổng tiền', type: 'number' },
];

const STATUS_BADGE_STYLES: Record<
  TrangThaiDonHang,
  { bg: string; text: string; dot: string; stroke: string }
> = {
  cho_xac_nhan: { bg: 'bg-amber-50', text: 'text-amber-700', dot: 'bg-amber-500', stroke: '#d97706' },
  da_xac_nhan: { bg: 'bg-sky-50', text: 'text-sky-700', dot: 'bg-sky-500', stroke: '#0284c7' },
  dang_giao: { bg: 'bg-violet-50', text: 'text-violet-700', dot: 'bg-violet-500', stroke: '#7c3aed' },
  hoan_tat: { bg: 'bg-emerald-50', text: 'text-emerald-700', dot: 'bg-emerald-500', stroke: '#059669' },
  da_hoan_hang: { bg: 'bg-indigo-50', text: 'text-indigo-700', dot: 'bg-indigo-500', stroke: '#4f46e5' },
  giao_that_bai: { bg: 'bg-orange-50', text: 'text-orange-700', dot: 'bg-orange-500', stroke: '#ea580c' },
  da_huy: { bg: 'bg-red-50', text: 'text-red-700', dot: 'bg-red-500', stroke: '#dc2626' },
};

const DashboardSkeleton: React.FC = () => (
  <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Đang tải dữ liệu tổng quan">
    <div className="h-20 rounded-xl border border-stone-200 bg-white" />
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-36 rounded-xl border border-stone-200 bg-white p-5">
          <div className="h-4 w-24 rounded bg-stone-200" />
          <div className="mt-4 h-8 w-36 rounded bg-stone-200" />
          <div className="mt-4 h-3 w-full rounded bg-stone-100" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="h-80 rounded-xl border border-stone-200 bg-white xl:col-span-8" />
      <div className="h-80 rounded-xl border border-stone-200 bg-white xl:col-span-4" />
    </div>
    <div className="h-96 rounded-xl border border-stone-200 bg-white" />
  </div>
);

export const AdminDashboardPage: React.FC = () => {
  const { db, loading, updateOrderStatus } = useStore();
  const navigate = useNavigate();

  const [timeframe, setTimeframe] = useState<TimeframeKey>('all');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [chartMetric, setChartMetric] = useState<ChartMetricKey>('revenue');
  const [revenueChartType, setRevenueChartType] = useState<RevenueChartType>('bar');
  const [statusChartType, setStatusChartType] = useState<StatusChartType>('donut');
  const [categoryChartType, setCategoryChartType] = useState<CategoryChartType>('hbar');
  const [topProductChartType, setTopProductChartType] = useState<TopProductChartType>('list');
  const [hoveredBarKey, setHoveredBarKey] = useState<string | null>(null);
  const [hoveredStatus, setHoveredStatus] = useState<TrangThaiDonHang | null>(null);
  const [hoveredCategoryId, setHoveredCategoryId] = useState<number | null>(null);

  // Recent Orders Table controls (search, filter, sort, pagination)
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | TrangThaiDonHang>('ALL');
  const [sortField, setSortField] = useState<OrderSortField>('date');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [orderPage, setOrderPage] = useState(1);
  const PAGE_SIZE = 6;

  // Determine earliest/latest order dates for smart preset calculation
  const orderDateBounds = useMemo(() => {
    const keys = db.don_hang
      .map((d) => parseOrderDateKey(d.ngay_dat))
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort();
    const todayStr = toDateInputStr(new Date());
    return {
      earliest: keys[0] ?? todayStr,
      latest: keys[keys.length - 1] ?? todayStr,
    };
  }, [db.don_hang]);

  const applyTimeframePreset = (preset: TimeframeKey) => {
    setTimeframe(preset);
    if (preset === 'all') {
      setStartDate('');
      setEndDate('');
      return;
    }
    const anchor = new Date(`${orderDateBounds.latest}T00:00:00`);
    if (preset === 'this_month') {
      const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      setStartDate(toDateInputStr(monthStart));
      setEndDate(orderDateBounds.latest);
      return;
    }
    if (preset === 'custom') {
      if (!startDate) setStartDate(orderDateBounds.earliest);
      if (!endDate) setEndDate(orderDateBounds.latest);
      return;
    }
    const days = preset === '7d' ? 6 : preset === '30d' ? 29 : 89;
    const from = new Date(anchor.getTime() - days * 24 * 60 * 60 * 1000);
    setStartDate(toDateInputStr(from));
    setEndDate(orderDateBounds.latest);
  };

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    setTimeframe(val || endDate ? 'custom' : 'all');
  };

  const handleEndDateChange = (val: string) => {
    setEndDate(val);
    setTimeframe(startDate || val ? 'custom' : 'all');
  };

  const effectiveDateRange = useMemo(() => {
    if (timeframe === 'all' && !startDate && !endDate) {
      return { from: '', to: '', swapped: false };
    }
    if (startDate && endDate && startDate > endDate) {
      return { from: endDate, to: startDate, swapped: true };
    }
    return { from: startDate, to: endDate, swapped: false };
  }, [timeframe, startDate, endDate]);

  // Filter orders by selected date range (inclusive YYYY-MM-DD comparison)
  const scopedOrders = useMemo(() => {
    const { from, to } = effectiveDateRange;
    if (!from && !to) return db.don_hang;
    return db.don_hang.filter((d) => {
      const key = parseOrderDateKey(d.ngay_dat);
      if (!key) return false;
      if (from && key < from) return false;
      if (to && key > to) return false;
      return true;
    });
  }, [db.don_hang, effectiveDateRange]);

  const paidOrders = useMemo(() => {
    const { from, to } = effectiveDateRange;
    return db.don_hang.filter(order => {
      if (order.trang_thai !== 'hoan_tat' || !order.thu_cod_luc) return false;
      const day = order.thu_cod_luc.slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    });
  }, [db.don_hang, effectiveDateRange]);

  const totalRevenue = useMemo(
    () => paidOrders.reduce((sum, d) => sum + getOrderRevenue(db, d), 0),
    [db, paidOrders]
  );

  const completedOrders = scopedOrders.filter((d) => d.trang_thai === 'hoan_tat').length;
  const pendingOrders = db.don_hang.filter((d) => d.trang_thai === 'cho_xac_nhan').length;
  const shippingOrders = scopedOrders.filter((d) => d.trang_thai === 'dang_giao').length;
  const completionRate =
    scopedOrders.length > 0 ? Math.round((completedOrders / scopedOrders.length) * 100) : 0;

  const avgOrderValue =
    paidOrders.length > 0 ? Math.round(totalRevenue / paidOrders.length) : 0;

  const visibleProducts = db.san_pham.filter((p) => p.hien_thi === 1).length;
  const totalStockQty = useMemo(
    () => db.quy_cach.reduce((sum, q) => sum + q.so_luong_ton, 0),
    [db.quy_cach]
  );
  const activePromosList = useMemo(
    () => db.khuyen_mai.filter((km) => isPromotionActive(km)),
    [db.khuyen_mai]
  );
  const discountedProducts = db.san_pham.filter(
    (p) => getProductBestDiscount(db, p.ma_san_pham) !== null
  ).length;
  const verifiedCustomers = db.khach_hang.filter((k) => Boolean(k.xac_minh_so_dien_thoai_luc)).length;
  const verifiedRate =
    db.khach_hang.length > 0 ? Math.round((verifiedCustomers / db.khach_hang.length) * 100) : 0;

  const totalUnitsSold = useMemo(() => {
    const validIds = new Set(paidOrders.map((o) => o.ma_don_hang));
    return db.chi_tiet_don_hang
      .filter((ct) => validIds.has(ct.ma_don_hang))
      .reduce((sum, ct) => sum + ct.so_luong, 0);
  }, [db.chi_tiet_don_hang, paidOrders]);

  const avgUnitsPerOrder =
    paidOrders.length > 0 ? (totalUnitsSold / paidOrders.length).toFixed(1) : '0';

  // Daily Revenue & Orders series
  const revenueByDate = useMemo(() => {
    const map = new Map<string, { key: string; label: string; revenue: number; orders: number }>();
    paidOrders.forEach((o) => {
      const dateKey = o.thu_cod_luc!.slice(0, 10);
      const parts = dateKey.split('-');
      const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : dateKey;
      const cur = map.get(dateKey) ?? { key: dateKey, label, revenue: 0, orders: 0 };
      cur.revenue += getOrderRevenue(db, o);
      cur.orders += 1;
      map.set(dateKey, cur);
    });
    const sorted = Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
    return effectiveDateRange.from || effectiveDateRange.to ? sorted.slice(-31) : sorted.slice(-14);
  }, [db, paidOrders, effectiveDateRange]);

  const maxChartVal = Math.max(
    ...revenueByDate.map((d) => (chartMetric === 'revenue' ? d.revenue : d.orders)),
    1
  );

  // Mini sparkline polyline points for KPI card #1
  const sparklinePoints = useMemo(() => {
    if (revenueByDate.length < 2) return '';
    const maxV = Math.max(...revenueByDate.map((d) => d.revenue), 1);
    const w = 96;
    const h = 28;
    return revenueByDate
      .map((d, idx) => {
        const x = (idx / (revenueByDate.length - 1)) * w;
        const y = h - (d.revenue / maxV) * (h - 4) - 2;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [revenueByDate]);

  // Donut Chart: Order status composition
  const statusChartData = useMemo(() => {
    const statuses: TrangThaiDonHang[] = [
      'hoan_tat',
      'dang_giao',
      'da_xac_nhan',
      'cho_xac_nhan',
      'giao_that_bai',
      'da_hoan_hang',
      'da_huy',
    ];
    const total = scopedOrders.length;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offsetAcc = 0;

    return statuses.map((st) => {
      const count = scopedOrders.filter((o) => o.trang_thai === st).length;
      const ratio = total > 0 ? count / total : 0;
      const dash = ratio * circumference;
      const seg = {
        status: st,
        label: ORDER_STATUS_META[st].label,
        stroke: STATUS_BADGE_STYLES[st].stroke,
        dot: STATUS_BADGE_STYLES[st].dot,
        count,
        percent: Math.round(ratio * 100),
        dash,
        offset: -offsetAcc,
        circumference,
      };
      offsetAcc += dash;
      return seg;
    });
  }, [scopedOrders]);

  const activeDonutSeg = hoveredStatus
    ? statusChartData.find((s) => s.status === hoveredStatus)
    : null;

  // Horizontal bar ranking: Category Revenue & Product count
  const categoryStats = useMemo(() => {
    const revenueMap = new Map<number, number>();
    const soldMap = new Map<number, number>();

    paidOrders.flatMap((o) => getOrderItemRevenues(db, o)).forEach(({ item: ct, revenue }) => {
      const qc = db.quy_cach.find((q) => q.ma_quy_cach === ct.ma_quy_cach);
      const sp = qc ? db.san_pham.find((p) => p.ma_san_pham === qc.ma_san_pham) : undefined;
      if (!sp) return;
      revenueMap.set(
        sp.ma_danh_muc,
        (revenueMap.get(sp.ma_danh_muc) ?? 0) + revenue
      );
      soldMap.set(sp.ma_danh_muc, (soldMap.get(sp.ma_danh_muc) ?? 0) + ct.so_luong);
    });

    return db.danh_muc
      .map((dm) => ({
        ma_danh_muc: dm.ma_danh_muc,
        ten_danh_muc: dm.ten_danh_muc,
        productCount: db.san_pham.filter((p) => p.ma_danh_muc === dm.ma_danh_muc).length,
        revenue: revenueMap.get(dm.ma_danh_muc) ?? 0,
        sold: soldMap.get(dm.ma_danh_muc) ?? 0,
      }))
      .sort((a, b) => b.revenue - a.revenue || b.productCount - a.productCount);
  }, [db, paidOrders]);

  const maxCategoryMetric = Math.max(
    ...categoryStats.map((c) => (c.revenue > 0 ? c.revenue : c.productCount)),
    1
  );
  const hasCategoryRevenue = categoryStats.some((c) => c.revenue > 0);
  const maxStatusCount = Math.max(...statusChartData.map((s) => s.count), 1);

  const categoryDonutData = useMemo(() => {
    const total = categoryStats.reduce(
      (sum, c) => sum + (hasCategoryRevenue ? c.revenue : c.productCount),
      0
    );
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offsetAcc = 0;

    return categoryStats.map((cat, idx) => {
      const value = hasCategoryRevenue ? cat.revenue : cat.productCount;
      const ratio = total > 0 ? value / total : 0;
      const dash = ratio * circumference;
      const seg = {
        ...cat,
        value,
        color: CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length],
        percent: Math.round(ratio * 100),
        dash,
        offset: -offsetAcc,
        circumference,
      };
      offsetAcc += dash;
      return seg;
    });
  }, [categoryStats, hasCategoryRevenue]);

  const activeCategorySeg = hoveredCategoryId
    ? categoryDonutData.find((c) => c.ma_danh_muc === hoveredCategoryId) ?? null
    : null;

  // Top selling products
  const topProducts = useMemo(() => {
    const agg = new Map<number, { id: number; name: string; qty: number; revenue: number }>();

    paidOrders.flatMap((o) => getOrderItemRevenues(db, o)).forEach(({ item: ct, revenue }) => {
      const qc = db.quy_cach.find((q) => q.ma_quy_cach === ct.ma_quy_cach);
      const spId = qc?.ma_san_pham ?? ct.ma_quy_cach;
      const sp = qc ? db.san_pham.find((p) => p.ma_san_pham === qc.ma_san_pham) : undefined;
      const cur = agg.get(spId) ?? {
        id: spId,
        name: sp?.ten_san_pham ?? ct.ten_san_pham_luc_dat,
        qty: 0,
        revenue: 0,
      };
      cur.qty += ct.so_luong;
      cur.revenue += revenue;
      agg.set(spId, cur);
    });

    return Array.from(agg.values())
      .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty)
      .slice(0, 5);
  }, [db, paidOrders]);

  const maxTopRevenue = Math.max(...topProducts.map((t) => t.revenue), 1);

  // Filtered, sorted & paginated Recent Orders Table (respects selected date range)
  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const list = scopedOrders.filter((o) => {
      if (orderStatusFilter !== 'ALL' && o.trang_thai !== orderStatusFilter) return false;
      if (q) {
        const hay = `${o.ma_tra_cuu} ${o.ten_nguoi_nhan} ${o.so_dien_thoai_nhan}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.slice().sort((a, b) => {
      if (sortField === 'total') {
        return compareValues(getOrderTotal(db, a), getOrderTotal(db, b), sortDir);
      }
      if (sortField === 'code') {
        return compareValues(a.ma_tra_cuu, b.ma_tra_cuu, sortDir);
      }
      if (sortField === 'customer') {
        return compareValues(a.ten_nguoi_nhan, b.ten_nguoi_nhan, sortDir);
      }
      if (sortField === 'status') {
        return compareValues(ORDER_STATUS_META[a.trang_thai].label, ORDER_STATUS_META[b.trang_thai].label, sortDir);
      }
      return compareValues(a.ngay_dat, b.ngay_dat, sortDir);
    });
  }, [db, scopedOrders, orderSearch, orderStatusFilter, sortField, sortDir]);

  const totalOrderPages = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safeOrderPage = Math.min(orderPage, totalOrderPages);
  const paginatedOrders = filteredOrders.slice(
    (safeOrderPage - 1) * PAGE_SIZE,
    safeOrderPage * PAGE_SIZE
  );

  const toggleSort = (field: OrderSortField) => {
    const next = toggleSortState(sortField, sortDir, field);
    setSortField(next.key);
    setSortDir(next.dir);
    setOrderPage(1);
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  const yTicks = [1, 0.75, 0.5, 0.25, 0];

  return (
    <div className="space-y-6">
      {/* Top Toolbar: Title, Primary Actions & Flexible Date Range Filter */}
      <div className="space-y-4 rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-extrabold tracking-tight text-stone-900">
                Tổng quan vận hành
              </h1>
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70"
                role="status"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                Dữ liệu thời gian thực
              </span>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-stone-500">
              Theo dõi doanh thu thuần, luồng đơn COD, hiệu suất danh mục và tồn kho sản phẩm
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/quan-ly-kho"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-bold leading-none text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700"
            >
              <PackagePlus size={15} className="shrink-0" aria-hidden="true" />
              <span>Quản lý kho</span>
            </Link>

            <Link
              to="/admin/quan-ly-san-pham/them"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-brand-600 bg-brand-600 px-3.5 text-xs font-bold leading-none text-white transition-colors hover:border-brand-700 hover:bg-brand-700"
            >
              <Plus size={15} className="shrink-0" aria-hidden="true" />
              <span>Thêm sản phẩm</span>
            </Link>
          </div>
        </div>

        {/* Flexible Date Range Bar */}
        <div className="flex flex-col gap-2.5 border-t border-stone-100 pt-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-stone-600">
              <Calendar size={14} className="shrink-0 text-brand-600" aria-hidden="true" />
              <span>Thời gian:</span>
            </span>

            {/* Mobile Dropdown (< 640px) */}
            <select
              aria-label="Chọn nhanh khoảng thời gian thống kê"
              value={timeframe}
              onChange={(e) => {
                applyTimeframePreset(e.target.value as TimeframeKey);
                setOrderPage(1);
              }}
              className="h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:hidden"
            >
              <option value="all">Tất cả thời gian</option>
              <option value="7d">7 ngày gần nhất</option>
              <option value="30d">30 ngày gần nhất</option>
              <option value="90d">90 ngày gần nhất</option>
              <option value="this_month">Tháng này</option>
              <option value="custom">Tùy chỉnh</option>
            </select>

            {/* Tablet & Desktop Segmented Buttons (>= 640px) */}
            <div
              className="hidden sm:inline-flex flex-wrap items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs font-semibold"
              role="group"
              aria-label="Chọn nhanh khoảng thời gian thống kê"
            >
              {(
                [
                  { key: 'all', label: 'Tất cả' },
                  { key: '7d', label: '7 ngày' },
                  { key: '30d', label: '30 ngày' },
                  { key: '90d', label: '90 ngày' },
                  { key: 'this_month', label: 'Tháng này' },
                  { key: 'custom', label: 'Tùy chỉnh' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={timeframe === opt.key}
                  onClick={() => {
                    applyTimeframePreset(opt.key);
                    setOrderPage(1);
                  }}
                  className={`inline-flex h-9 shrink-0 items-center justify-center px-3 text-xs font-semibold leading-none transition-colors ${
                    timeframe === opt.key
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600">
              <span className="shrink-0">Từ</span>
              <input
                type="date"
                aria-label="Ngày bắt đầu thống kê"
                value={startDate}
                max={endDate || undefined}
                onChange={(e) => {
                  handleStartDateChange(e.target.value);
                  setOrderPage(1);
                }}
                className="h-10 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800 tabular-nums transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </label>
            <span className="text-xs font-semibold text-stone-400">→</span>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600">
              <span className="shrink-0">Đến</span>
              <input
                type="date"
                aria-label="Ngày kết thúc thống kê"
                value={endDate}
                min={startDate || undefined}
                onChange={(e) => {
                  handleEndDateChange(e.target.value);
                  setOrderPage(1);
                }}
                className="h-10 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold text-stone-800 tabular-nums transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </label>
            {(startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  applyTimeframePreset('all');
                  setOrderPage(1);
                }}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-semibold leading-none text-stone-600 transition-colors hover:border-stone-300 hover:bg-stone-100 hover:text-stone-900"
                title="Đặt lại về toàn bộ thời gian"
              >
                <RotateCcw size={14} className="shrink-0" aria-hidden="true" />
                <span>Đặt lại</span>
              </button>
            )}
          </div>
        </div>

        {(effectiveDateRange.from || effectiveDateRange.to) && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-stone-500">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-brand-50/70 px-2 py-0.5 font-semibold text-brand-800">
              Đang lọc:{' '}
              {effectiveDateRange.from ? formatShortVNDate(effectiveDateRange.from) : 'Đầu kỳ'} –{' '}
              {effectiveDateRange.to ? formatShortVNDate(effectiveDateRange.to) : 'Hiện tại'}
            </span>
            <span className="tabular-nums">
              {scopedOrders.length} đơn hàng trong khoảng thời gian này
            </span>
            {effectiveDateRange.swapped && (
              <span className="text-amber-700">
                (Đã tự động hoán đổi vì ngày bắt đầu lớn hơn ngày kết thúc)
              </span>
            )}
          </div>
        )}
      </div>

      {/* 4 Primary KPI Stat Cards */}
      <section aria-label="Chỉ số kinh doanh chính" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* KPI 1: Net Revenue + Inline Sparkline */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 transition-colors hover:border-brand-300/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-500">Doanh thu thuần</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
              <Wallet size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-end justify-between gap-2">
            <strong className="text-2xl font-extrabold tracking-tight text-stone-900 tabular-nums">
              {formatVND(totalRevenue)}
            </strong>
            {sparklinePoints && (
              <svg
                viewBox="0 0 96 28"
                className="h-7 w-20 shrink-0 text-brand-500"
                aria-hidden="true"
              >
                <polyline
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={sparklinePoints}
                />
              </svg>
            )}
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-700">
              <ArrowUpRight size={14} aria-hidden="true" />
              <span className="sr-only">Tỷ lệ hoàn tất</span>
              {completionRate}% hoàn tất
            </span>
            <span className="text-stone-400">·</span>
            <span className="text-stone-500 tabular-nums">{completedOrders} đơn thành công</span>
          </div>
        </div>

        {/* KPI 2: Orders + Progress Breakdown */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 transition-colors hover:border-brand-300/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-500">Tổng đơn hàng</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <ReceiptText size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <strong className="text-2xl font-extrabold tracking-tight text-stone-900 tabular-nums">
              {scopedOrders.length}
            </strong>
            <span className="text-xs font-medium text-stone-500 tabular-nums">
              ({shippingOrders} đang giao)
            </span>
          </div>
          <div className="mt-3 space-y-1.5">
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-500"
                style={{ width: `${completionRate}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              {pendingOrders > 0 ? (
                <Link
                  to="/admin/xac-nhan-don"
                  className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline"
                >
                  <ClipboardCheck size={13} aria-hidden="true" />
                  <span className="tabular-nums">{pendingOrders} chờ xác nhận</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Không có đơn tồn
                </span>
              )}
              <span className="text-stone-400 tabular-nums">{paidOrders.length} đã thu COD</span>
            </div>
          </div>
        </div>

        {/* KPI 3: Average Order Value */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 transition-colors hover:border-brand-300/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-500">Giá trị TB / đơn</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-gold-50 text-gold-600">
              <TrendingUp size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3">
            <strong className="text-2xl font-extrabold tracking-tight text-stone-900 tabular-nums">
              {formatVND(avgOrderValue)}
            </strong>
          </div>
          <div className="mt-3 flex items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-0.5 font-semibold text-brand-700 tabular-nums">
              <ArrowUpRight size={14} aria-hidden="true" />
              {totalUnitsSold} SP đã bán
            </span>
            <span className="text-stone-400">·</span>
            <span className="text-stone-500 tabular-nums">~{avgUnitsPerOrder} SP/đơn</span>
          </div>
        </div>

        {/* KPI 4: Catalog & Inventory Overview */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-5 transition-colors hover:border-brand-300/80">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-stone-500">Sản phẩm &amp; Tồn kho</span>
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Package size={18} aria-hidden="true" />
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <strong className="text-2xl font-extrabold tracking-tight text-stone-900 tabular-nums">
              {totalStockQty.toLocaleString('vi-VN')}
            </strong>
            <span className="text-xs font-semibold text-stone-500">SP trong kho</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-1.5 text-xs">
            <span className="font-semibold text-brand-700 tabular-nums">
              {visibleProducts}/{db.san_pham.length} SP đang hiện
            </span>
            <span className="text-stone-400 tabular-nums">{db.quy_cach.length} SKU</span>
          </div>
        </div>
      </section>

      {/* Charts Row 1: Revenue/Orders Bar Chart (8 cols) + Order Status Donut (4 cols) */}
      <section className="grid grid-cols-1 gap-4 xl:grid-cols-12" aria-label="Biểu đồ phân tích doanh thu và đơn hàng">
        {/* Bar Chart */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">
                {chartMetric === 'revenue'
                  ? 'Doanh thu theo ngày (VNĐ)'
                  : 'Số lượng đơn hàng theo ngày'}
              </h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Thống kê {revenueByDate.length} ngày có phát sinh đơn gần nhất · không tính đơn hủy
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs font-semibold"
                role="group"
                aria-label="Chọn chỉ số biểu đồ"
              >
                <button
                  type="button"
                  aria-pressed={chartMetric === 'revenue'}
                  onClick={() => setChartMetric('revenue')}
                  className={`inline-flex h-full shrink-0 items-center justify-center px-3 text-xs font-semibold leading-none transition-colors ${
                    chartMetric === 'revenue'
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                  }`}
                >
                  Doanh thu
                </button>
                <button
                  type="button"
                  aria-pressed={chartMetric === 'orders'}
                  onClick={() => setChartMetric('orders')}
                  className={`inline-flex h-full shrink-0 items-center justify-center px-3 text-xs font-semibold leading-none transition-colors ${
                    chartMetric === 'orders'
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                  }`}
                >
                  Số đơn
                </button>
              </div>

              <div
                className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs"
                role="group"
                aria-label="Chọn loại biểu đồ doanh thu"
              >
                {(
                  [
                    { key: 'bar', label: 'Biểu đồ cột', icon: <BarChart3 size={16} /> },
                    { key: 'line', label: 'Biểu đồ đường', icon: <LineChart size={16} /> },
                    { key: 'area', label: 'Biểu đồ miền', icon: <AreaChart size={16} /> },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={revenueChartType === t.key}
                    aria-label={t.label}
                    title={t.label}
                    onClick={() => setRevenueChartType(t.key)}
                    className={`inline-flex h-full aspect-square shrink-0 items-center justify-center transition-colors ${
                      revenueChartType === t.key
                        ? 'bg-brand-600 text-white'
                        : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                    }`}
                  >
                    {t.icon}
                  </button>
                ))}
              </div>

              <Link
                to="/admin/don-hang"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition-colors hover:border-brand-400 hover:text-brand-700"
                title="Mở danh sách đơn hàng"
                aria-label="Mở danh sách đơn hàng"
              >
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>

          {revenueByDate.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center py-14 text-center">
              <ReceiptText size={28} className="text-stone-300" aria-hidden="true" />
              <p className="mt-2 text-sm font-medium text-stone-500">
                Chưa có dữ liệu đơn hàng trong khoảng thời gian đã chọn.
              </p>
            </div>
          ) : (
            <div className="mt-5 flex-1 overflow-x-auto pb-1">
              <div
                className="relative flex gap-3"
                style={{ minWidth: Math.max(460, revenueByDate.length * 46) }}
              >
                {/* Y-Axis labels (starts at 0) */}
                <div
                  className="flex h-52 w-12 shrink-0 flex-col justify-between pb-6 text-right text-[11px] font-medium text-stone-400 tabular-nums"
                  aria-hidden="true"
                >
                  {yTicks.map((ratio) => {
                    const val = Math.round(maxChartVal * ratio);
                    return (
                      <span key={ratio}>
                        {chartMetric === 'revenue' ? formatCompactVND(val) : val}
                      </span>
                    );
                  })}
                </div>

                {/* Plot area with dashed horizontal gridlines */}
                <div className="relative flex-1">
                  <div
                    className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
                    aria-hidden="true"
                  >
                    {yTicks.map((ratio) => (
                      <div
                        key={ratio}
                        className={`w-full border-t ${
                          ratio === 0 ? 'border-stone-200' : 'border-dashed border-stone-200/80'
                        }`}
                      />
                    ))}
                  </div>

                  {revenueChartType === 'bar' ? (
                    <div className="relative z-10 flex h-52 items-end justify-around gap-2 px-1">
                      {revenueByDate.map((item) => {
                        const metricVal = chartMetric === 'revenue' ? item.revenue : item.orders;
                        const heightPct = Math.max(6, Math.round((metricVal / maxChartVal) * 100));
                        const isHovered = hoveredBarKey === item.key;

                        return (
                          <div
                            key={item.key}
                            className="group relative flex h-full flex-1 flex-col items-center justify-end"
                          >
                            {isHovered && (
                              <div
                                role="tooltip"
                                className="pointer-events-none absolute -top-2 z-20 -translate-y-full whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg"
                              >
                                <div className="font-bold text-emerald-300">{item.label}</div>
                                <div className="tabular-nums">{formatVND(item.revenue)}</div>
                                <div className="text-stone-300 tabular-nums">{item.orders} đơn hàng</div>
                              </div>
                            )}

                            <div className="flex h-[calc(100%-24px)] w-full max-w-10 items-end justify-center">
                              <button
                                type="button"
                                onMouseEnter={() => setHoveredBarKey(item.key)}
                                onMouseLeave={() => setHoveredBarKey(null)}
                                onFocus={() => setHoveredBarKey(item.key)}
                                onBlur={() => setHoveredBarKey(null)}
                                aria-label={`Ngày ${item.label}: ${formatVND(item.revenue)}, ${item.orders} đơn`}
                                style={{ height: `${heightPct}%` }}
                                className={`w-full rounded-t-md transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                                  chartMetric === 'revenue'
                                    ? isHovered
                                      ? 'bg-brand-500'
                                      : 'bg-brand-600'
                                    : isHovered
                                    ? 'bg-gold-400'
                                    : 'bg-gold-500'
                                }`}
                              />
                            </div>

                            <span className="mt-1.5 h-4 text-[11px] font-semibold text-stone-500 tabular-nums">
                              {item.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Line / Area Chart View */
                    <div className="relative z-10 flex h-52 flex-col">
                      <div className="relative h-[calc(100%-24px)] w-full">
                        {(() => {
                          const svgW = 600;
                          const svgH = 180;
                          const padX = 24;
                          const padY = 12;
                          const plotW = svgW - padX * 2;
                          const plotH = svgH - padY * 2;
                          const strokeColor = chartMetric === 'revenue' ? '#15803d' : '#d97706';
                          const fillColor = chartMetric === 'revenue' ? '#16a34a' : '#f59e0b';
                          const pts = revenueByDate.map((item, idx) => {
                            const val = chartMetric === 'revenue' ? item.revenue : item.orders;
                            const x =
                              revenueByDate.length === 1
                                ? svgW / 2
                                : padX + (idx / (revenueByDate.length - 1)) * plotW;
                            const y = padY + plotH - (val / maxChartVal) * plotH;
                            return { item, x, y };
                          });
                          const linePoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
                          const areaPath =
                            pts.length > 0
                              ? `M ${pts[0].x.toFixed(1)},${(padY + plotH).toFixed(1)} ${pts
                                  .map((p) => `L ${p.x.toFixed(1)},${p.y.toFixed(1)}`)
                                  .join(' ')} L ${pts[pts.length - 1].x.toFixed(1)},${(
                                  padY + plotH
                                ).toFixed(1)} Z`
                              : '';

                          return (
                            <>
                              <svg
                                viewBox={`0 0 ${svgW} ${svgH}`}
                                preserveAspectRatio="none"
                                className="h-full w-full overflow-visible"
                                aria-label={
                                  revenueChartType === 'area'
                                    ? 'Biểu đồ miền doanh thu theo ngày'
                                    : 'Biểu đồ đường doanh thu theo ngày'
                                }
                              >
                                {revenueChartType === 'area' && areaPath && (
                                  <path d={areaPath} fill={fillColor} fillOpacity="0.14" />
                                )}
                                {pts.length > 1 && (
                                  <polyline
                                    fill="none"
                                    stroke={strokeColor}
                                    strokeWidth="2.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    points={linePoints}
                                  />
                                )}
                                {pts.map(({ item, x, y }) => {
                                  const isHovered = hoveredBarKey === item.key;
                                  return (
                                    <g key={item.key}>
                                      {isHovered && (
                                        <line
                                          x1={x}
                                          x2={x}
                                          y1={padY}
                                          y2={padY + plotH}
                                          stroke={strokeColor}
                                          strokeOpacity="0.3"
                                          strokeDasharray="3 3"
                                        />
                                      )}
                                      <circle
                                        cx={x}
                                        cy={y}
                                        r={isHovered ? 6 : 4}
                                        fill="#ffffff"
                                        stroke={strokeColor}
                                        strokeWidth={isHovered ? 3 : 2.25}
                                        className="cursor-pointer transition-all duration-150"
                                        onMouseEnter={() => setHoveredBarKey(item.key)}
                                        onMouseLeave={() => setHoveredBarKey(null)}
                                      />
                                    </g>
                                  );
                                })}
                              </svg>

                              {/* Interactive hover tooltip overlay for Line/Area */}
                              {hoveredBarKey && (() => {
                                const hitIdx = revenueByDate.findIndex((d) => d.key === hoveredBarKey);
                                if (hitIdx === -1) return null;
                                const hit = revenueByDate[hitIdx];
                                const leftPct =
                                  revenueByDate.length === 1
                                    ? 50
                                    : Math.min(
                                        88,
                                        Math.max(12, (hitIdx / (revenueByDate.length - 1)) * 100)
                                      );
                                return (
                                  <div
                                    role="tooltip"
                                    style={{ left: `${leftPct}%` }}
                                    className="pointer-events-none absolute top-1 z-20 -translate-x-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-[11px] text-white shadow-lg"
                                  >
                                    <div className="font-bold text-emerald-300">{hit.label}</div>
                                    <div className="tabular-nums">{formatVND(hit.revenue)}</div>
                                    <div className="text-stone-300 tabular-nums">{hit.orders} đơn hàng</div>
                                  </div>
                                );
                              })()}
                            </>
                          );
                        })()}
                      </div>

                      {/* X-Axis labels */}
                      <div className="mt-1.5 flex h-4 items-center justify-between px-2">
                        {revenueByDate.map((item) => (
                          <button
                            key={item.key}
                            type="button"
                            onMouseEnter={() => setHoveredBarKey(item.key)}
                            onMouseLeave={() => setHoveredBarKey(null)}
                            onFocus={() => setHoveredBarKey(item.key)}
                            onBlur={() => setHoveredBarKey(null)}
                            className={`text-[11px] font-semibold tabular-nums transition-colors ${
                              hoveredBarKey === item.key ? 'text-brand-700' : 'text-stone-500'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Order Status Chart (Donut / Stacked Bar / Horizontal Bar) */}
        <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 xl:col-span-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-stone-900">Phân bổ trạng thái đơn COD</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Nhấn vào trạng thái để lọc nhanh bảng đơn hàng bên dưới
              </p>
            </div>
            <div
              className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs"
              role="group"
              aria-label="Chọn loại biểu đồ trạng thái đơn"
            >
              {(
                [
                  { key: 'donut', label: 'Biểu đồ vòng', icon: <PieChart size={16} /> },
                  { key: 'stacked', label: 'Thanh tỷ trọng', icon: <AlignLeft size={16} /> },
                  { key: 'hbar', label: 'Biểu đồ cột ngang', icon: <BarChart3 size={16} /> },
                ] as const
              ).map((t) => (
                <button
                  key={t.key}
                  type="button"
                  aria-pressed={statusChartType === t.key}
                  aria-label={t.label}
                  title={t.label}
                  onClick={() => setStatusChartType(t.key)}
                  className={`inline-flex h-full aspect-square shrink-0 items-center justify-center transition-colors ${
                    statusChartType === t.key
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                  }`}
                >
                  {t.icon}
                </button>
              ))}
            </div>
          </div>

          {statusChartType === 'donut' && (
            <div className="mt-5 flex flex-1 flex-col items-center justify-between gap-5 sm:flex-row xl:flex-col">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                <svg viewBox="0 0 160 160" className="h-full w-full" aria-label="Biểu đồ phân bổ trạng thái đơn hàng">
                  <circle
                    cx="80"
                    cy="80"
                    r="56"
                    fill="none"
                    stroke="#f1f5f3"
                    strokeWidth="18"
                  />
                  {statusChartData.map((seg) =>
                    seg.count > 0 ? (
                      <circle
                        key={seg.status}
                        cx="80"
                        cy="80"
                        r="56"
                        fill="none"
                        stroke={seg.stroke}
                        strokeWidth={hoveredStatus === seg.status ? 22 : 18}
                        strokeDasharray={`${seg.dash} ${seg.circumference - seg.dash}`}
                        strokeDashoffset={seg.offset}
                        transform="rotate(-90 80 80)"
                        className="cursor-pointer transition-all duration-150"
                        style={{
                          opacity: hoveredStatus && hoveredStatus !== seg.status ? 0.35 : 1,
                        }}
                        onMouseEnter={() => setHoveredStatus(seg.status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                      />
                    ) : null
                  )}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <strong className="text-2xl font-extrabold text-stone-900 tabular-nums">
                    {activeDonutSeg ? activeDonutSeg.count : scopedOrders.length}
                  </strong>
                  <span className="max-w-[92px] truncate text-[11px] font-semibold text-stone-500">
                    {activeDonutSeg ? `${activeDonutSeg.percent}% · ${activeDonutSeg.label}` : 'Tổng đơn'}
                  </span>
                </div>
              </div>

              <div className="w-full space-y-1.5">
                {statusChartData.map((seg) => (
                  <button
                    key={seg.status}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(seg.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onFocus={() => setHoveredStatus(seg.status)}
                    onBlur={() => setHoveredStatus(null)}
                    onClick={() => {
                      setOrderStatusFilter((prev) => (prev === seg.status ? 'ALL' : seg.status));
                      setOrderPage(1);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      hoveredStatus === seg.status || orderStatusFilter === seg.status
                        ? 'bg-stone-100 font-bold text-stone-900'
                        : 'text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${seg.dot}`} aria-hidden="true" />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="whitespace-nowrap font-bold text-stone-900 tabular-nums">
                      {seg.count}{' '}
                      <span className="font-medium text-stone-400">({seg.percent}%)</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {statusChartType === 'stacked' && (
            <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
              <div>
                <div className="mb-2 flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-stone-500">Tổng số đơn trong kỳ</span>
                  <strong className="text-xl font-extrabold text-stone-900 tabular-nums">
                    {scopedOrders.length} đơn
                  </strong>
                </div>
                <div
                  className="flex h-5 w-full overflow-hidden rounded-full bg-stone-100"
                  role="img"
                  aria-label="Thanh tỷ trọng trạng thái đơn hàng"
                >
                  {statusChartData.map((seg) =>
                    seg.count > 0 ? (
                      <div
                        key={seg.status}
                        title={`${seg.label}: ${seg.count} đơn (${seg.percent}%)`}
                        style={{
                          width: `${(seg.count / Math.max(scopedOrders.length, 1)) * 100}%`,
                          backgroundColor: seg.stroke,
                          opacity: hoveredStatus && hoveredStatus !== seg.status ? 0.4 : 1,
                        }}
                        className="h-full transition-opacity duration-150"
                        onMouseEnter={() => setHoveredStatus(seg.status)}
                        onMouseLeave={() => setHoveredStatus(null)}
                      />
                    ) : null
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                {statusChartData.map((seg) => (
                  <button
                    key={seg.status}
                    type="button"
                    onMouseEnter={() => setHoveredStatus(seg.status)}
                    onMouseLeave={() => setHoveredStatus(null)}
                    onClick={() => {
                      setOrderStatusFilter((prev) => (prev === seg.status ? 'ALL' : seg.status));
                      setOrderPage(1);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                      hoveredStatus === seg.status || orderStatusFilter === seg.status
                        ? 'bg-stone-100 font-bold text-stone-900'
                        : 'text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${seg.dot}`} aria-hidden="true" />
                      <span className="truncate">{seg.label}</span>
                    </span>
                    <span className="whitespace-nowrap font-bold text-stone-900 tabular-nums">
                      {seg.count} đơn{' '}
                      <span className="font-medium text-stone-400">({seg.percent}%)</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {statusChartType === 'hbar' && (
            <div className="mt-5 flex flex-1 flex-col justify-center space-y-3">
              {statusChartData.map((seg) => {
                const widthPct = seg.count > 0 ? Math.max(6, Math.round((seg.count / maxStatusCount) * 100)) : 0;
                return (
                  <button
                    key={seg.status}
                    type="button"
                    onClick={() => {
                      setOrderStatusFilter((prev) => (prev === seg.status ? 'ALL' : seg.status));
                      setOrderPage(1);
                    }}
                    className={`block w-full rounded-lg p-1.5 text-left transition-colors ${
                      orderStatusFilter === seg.status ? 'bg-stone-100' : 'hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="inline-flex items-center gap-2 font-semibold text-stone-700">
                        <span className={`h-2 w-2 rounded-full ${seg.dot}`} aria-hidden="true" />
                        <span>{seg.label}</span>
                      </span>
                      <span className="font-bold text-stone-900 tabular-nums">
                        {seg.count} <span className="font-medium text-stone-400">({seg.percent}%)</span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${widthPct}%`, backgroundColor: seg.stroke }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Analytics Row 2: Category Performance + Top Selling Products */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2" aria-label="Hiệu suất danh mục và sản phẩm bán chạy">
        {/* Category Performance (Horizontal Bar / Donut Share / Vertical Bar) */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">Doanh thu theo danh mục</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                {hasCategoryRevenue
                  ? 'So sánh doanh thu bán ra và quy mô sản phẩm từng danh mục'
                  : 'Phân bổ số lượng sản phẩm theo từng danh mục'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div
                className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs"
                role="group"
                aria-label="Chọn loại biểu đồ danh mục"
              >
                {(
                  [
                    { key: 'hbar', label: 'Biểu đồ cột ngang', icon: <AlignLeft size={16} /> },
                    { key: 'donut', label: 'Biểu đồ vòng tỷ trọng', icon: <PieChart size={16} /> },
                    { key: 'vbar', label: 'Biểu đồ cột dọc', icon: <BarChart3 size={16} /> },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={categoryChartType === t.key}
                    aria-label={t.label}
                    title={t.label}
                    onClick={() => setCategoryChartType(t.key)}
                    className={`inline-flex h-full aspect-square shrink-0 items-center justify-center transition-colors ${
                      categoryChartType === t.key
                        ? 'bg-brand-600 text-white'
                        : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                    }`}
                  >
                    {t.icon}
                  </button>
                ))}
              </div>
              <Link
                to="/admin/quan-ly-danh-muc"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition-colors hover:border-brand-400 hover:text-brand-700"
                title="Quản lý danh mục"
                aria-label="Quản lý danh mục"
              >
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>

          {categoryChartType === 'hbar' && (
            <div className="mt-4 space-y-3.5">
              {categoryStats.map((cat, idx) => {
                const metric = hasCategoryRevenue ? cat.revenue : cat.productCount;
                const pct = Math.max(metric > 0 ? 6 : 2, Math.round((metric / maxCategoryMetric) * 100));
                const barColor = CATEGORY_CHART_COLORS[idx % CATEGORY_CHART_COLORS.length];
                return (
                  <button
                    key={cat.ma_danh_muc}
                    type="button"
                    onClick={() => navigate(`/admin/quan-ly-danh-muc/${cat.ma_danh_muc}`)}
                    className="group block w-full rounded-lg p-1.5 text-left transition-colors hover:bg-stone-50"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-stone-800 group-hover:text-brand-700">
                        {cat.ten_danh_muc}
                      </span>
                      <span className="whitespace-nowrap text-stone-500 tabular-nums">
                        <strong className="font-bold text-stone-900">
                          {hasCategoryRevenue ? formatVND(cat.revenue) : `${cat.productCount} SP`}
                        </strong>
                        {hasCategoryRevenue && ` · ${cat.sold} đã bán · ${cat.productCount} SP`}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${pct}%`, backgroundColor: barColor }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {categoryChartType === 'donut' && (
            <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                <svg viewBox="0 0 160 160" className="h-full w-full" aria-label="Biểu đồ tỷ trọng theo danh mục">
                  <circle cx="80" cy="80" r="56" fill="none" stroke="#f1f5f3" strokeWidth="18" />
                  {categoryDonutData.map((seg) =>
                    seg.value > 0 ? (
                      <circle
                        key={seg.ma_danh_muc}
                        cx="80"
                        cy="80"
                        r="56"
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={hoveredCategoryId === seg.ma_danh_muc ? 22 : 18}
                        strokeDasharray={`${seg.dash} ${seg.circumference - seg.dash}`}
                        strokeDashoffset={seg.offset}
                        transform="rotate(-90 80 80)"
                        className="cursor-pointer transition-all duration-150"
                        style={{
                          opacity:
                            hoveredCategoryId && hoveredCategoryId !== seg.ma_danh_muc ? 0.35 : 1,
                        }}
                        onMouseEnter={() => setHoveredCategoryId(seg.ma_danh_muc)}
                        onMouseLeave={() => setHoveredCategoryId(null)}
                        onClick={() => navigate(`/admin/quan-ly-danh-muc/${seg.ma_danh_muc}`)}
                      />
                    ) : null
                  )}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                  <strong className="text-base font-extrabold text-stone-900 tabular-nums">
                    {activeCategorySeg
                      ? `${activeCategorySeg.percent}%`
                      : hasCategoryRevenue
                      ? formatCompactVND(totalRevenue)
                      : `${db.san_pham.length} SP`}
                  </strong>
                  <span className="max-w-[92px] truncate text-[11px] font-semibold text-stone-500">
                    {activeCategorySeg ? activeCategorySeg.ten_danh_muc : 'Tổng danh mục'}
                  </span>
                </div>
              </div>

              <div className="w-full space-y-1.5">
                {categoryDonutData.map((seg) => (
                  <button
                    key={seg.ma_danh_muc}
                    type="button"
                    onMouseEnter={() => setHoveredCategoryId(seg.ma_danh_muc)}
                    onMouseLeave={() => setHoveredCategoryId(null)}
                    onClick={() => navigate(`/admin/quan-ly-danh-muc/${seg.ma_danh_muc}`)}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                      hoveredCategoryId === seg.ma_danh_muc
                        ? 'bg-stone-100 font-bold text-stone-900'
                        : 'text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: seg.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate font-semibold text-stone-800">{seg.ten_danh_muc}</span>
                    </span>
                    <span className="whitespace-nowrap font-bold text-stone-900 tabular-nums">
                      {hasCategoryRevenue ? formatCompactVND(seg.revenue) : `${seg.productCount} SP`}{' '}
                      <span className="font-medium text-stone-400">({seg.percent}%)</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {categoryChartType === 'vbar' && (
            <div className="mt-5 overflow-x-auto pb-1">
              <div className="flex h-48 min-w-[300px] items-end justify-around gap-3 border-b border-stone-200 px-2 pt-5">
                {categoryDonutData.map((cat) => {
                  const heightPct = Math.max(
                    cat.value > 0 ? 10 : 3,
                    Math.round((cat.value / maxCategoryMetric) * 100)
                  );
                  return (
                    <button
                      key={cat.ma_danh_muc}
                      type="button"
                      onClick={() => navigate(`/admin/quan-ly-danh-muc/${cat.ma_danh_muc}`)}
                      className="group flex h-full min-w-[64px] flex-1 flex-col items-center justify-end"
                      title={`${cat.ten_danh_muc}: ${
                        hasCategoryRevenue ? formatVND(cat.revenue) : `${cat.productCount} SP`
                      }`}
                    >
                      <span className="mb-1 text-[11px] font-bold text-stone-700 tabular-nums">
                        {hasCategoryRevenue ? formatCompactVND(cat.revenue) : `${cat.productCount}`}
                      </span>
                      <div className="flex h-[calc(100%-42px)] w-full max-w-12 items-end justify-center">
                        <div
                          className="w-full rounded-t-md transition-all duration-300 group-hover:opacity-85"
                          style={{ height: `${heightPct}%`, backgroundColor: cat.color }}
                        />
                      </div>
                      <span className="mt-2 line-clamp-1 max-w-[84px] text-[11px] font-semibold text-stone-600 group-hover:text-brand-700">
                        {cat.ten_danh_muc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Top Selling Products (Ranked List / Vertical Bar Comparison) */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">Top sản phẩm bán chạy</h2>
              <p className="mt-0.5 text-xs text-stone-500">
                Xếp hạng theo tiền hàng đã thu COD
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div
                className="inline-flex h-10 shrink-0 items-center overflow-hidden rounded-lg border border-stone-200 bg-stone-100/75 p-0 text-xs"
                role="group"
                aria-label="Chọn loại hiển thị top sản phẩm"
              >
                {(
                  [
                    { key: 'list', label: 'Danh sách xếp hạng', icon: <ListOrdered size={16} /> },
                    { key: 'vbar', label: 'Biểu đồ cột so sánh', icon: <BarChart3 size={16} /> },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    aria-pressed={topProductChartType === t.key}
                    aria-label={t.label}
                    title={t.label}
                    onClick={() => setTopProductChartType(t.key)}
                    className={`inline-flex h-full aspect-square shrink-0 items-center justify-center transition-colors ${
                      topProductChartType === t.key
                        ? 'bg-brand-600 text-white'
                        : 'text-stone-600 hover:bg-white/80 hover:text-stone-900'
                    }`}
                  >
                    {t.icon}
                  </button>
                ))}
              </div>
              <Link
                to="/admin/quan-ly-san-pham"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition-colors hover:border-brand-400 hover:text-brand-700"
                title="Quản lý sản phẩm"
                aria-label="Quản lý sản phẩm"
              >
                <ArrowUpRight size={16} />
              </Link>
            </div>
          </div>

          {topProducts.length === 0 ? (
            <div className="py-12 text-center text-sm text-stone-500">
              Chưa có dữ liệu sản phẩm bán ra trong khoảng thời gian này.
            </div>
          ) : topProductChartType === 'list' ? (
            <div className="mt-4 space-y-2.5">
              {topProducts.map((tp, idx) => {
                const sharePct = Math.max(8, Math.round((tp.revenue / maxTopRevenue) * 100));
                return (
                  <Link
                    key={tp.id}
                    to={`/admin/quan-ly-san-pham/${tp.id}`}
                    className="group flex items-center gap-3 rounded-xl border border-stone-200/70 bg-stone-50/40 p-2.5 transition-colors hover:border-brand-300 hover:bg-white"
                  >
                    <span
                      className={`inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md text-xs font-extrabold tabular-nums ${
                        idx === 0
                          ? 'bg-gold-100 text-gold-700'
                          : 'bg-stone-200/70 text-stone-600'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <img
                      src={getProductPrimaryImage(db, tp.id)}
                      alt={tp.name}
                      onError={handleImageError}
                      className="h-10 w-10 shrink-0 rounded-lg border border-stone-200 bg-white object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="line-clamp-1 text-xs sm:text-sm font-bold text-stone-900 group-hover:text-brand-700">
                          {tp.name}
                        </strong>
                        <strong className="whitespace-nowrap text-xs sm:text-sm font-extrabold text-brand-700 tabular-nums">
                          {formatCompactVND(tp.revenue)}
                        </strong>
                      </div>
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-200/70">
                          <div
                            className="h-full rounded-full bg-brand-600"
                            style={{ width: `${sharePct}%` }}
                          />
                        </div>
                        <span className="shrink-0 text-[11px] font-medium text-stone-500 tabular-nums">
                          {tp.qty} SP
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 overflow-x-auto pb-1">
              <div className="flex h-52 min-w-[340px] items-end justify-around gap-3 border-b border-stone-200 px-2 pt-5">
                {topProducts.map((tp, idx) => {
                  const heightPct = Math.max(10, Math.round((tp.revenue / maxTopRevenue) * 100));
                  return (
                    <Link
                      key={tp.id}
                      to={`/admin/quan-ly-san-pham/${tp.id}`}
                      title={`${tp.name}: ${formatVND(tp.revenue)} (${tp.qty} SP)`}
                      className="group flex h-full min-w-[60px] flex-1 flex-col items-center justify-end"
                    >
                      <span className="mb-1 text-[11px] font-bold text-brand-700 tabular-nums">
                        {formatCompactVND(tp.revenue)}
                      </span>
                      <div className="flex h-[calc(100%-54px)] w-full max-w-12 items-end justify-center">
                        <div
                          className={`w-full rounded-t-md transition-all duration-300 ${
                            idx === 0
                              ? 'bg-brand-600 group-hover:bg-brand-500'
                              : 'bg-brand-500/80 group-hover:bg-brand-600'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="mt-1.5 line-clamp-1 max-w-[78px] text-[11px] font-bold text-stone-700 group-hover:text-brand-700">
                        #{idx + 1} {tp.name}
                      </span>
                      <span className="text-[10px] font-medium text-stone-400 tabular-nums">
                        {tp.qty} SP
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Operations Row: Full-Featured Orders Table (8 cols) + Tabbed Stock/Marketing Panel (4 cols) */}
      <section className="grid grid-cols-1 items-start gap-4 xl:grid-cols-12" aria-label="Bảng đơn hàng và điều phối kho">
        {/* Recent Orders Data Table */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200/90 bg-white xl:col-span-8">
          {/* Table Toolbar */}
          <div className="flex flex-col gap-3 border-b border-stone-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-stone-900">Đơn hàng gần đây</h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600 tabular-nums">
                {filteredOrders.length}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:flex-initial">
                <Search
                  size={14}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => {
                    setOrderSearch(e.target.value);
                    setOrderPage(1);
                  }}
                  placeholder="Tìm mã đơn, khách, SĐT..."
                  aria-label="Tìm kiếm đơn hàng gần đây"
                  className="h-9 w-full rounded-lg border border-stone-300 bg-white pl-8 pr-3 text-xs font-medium text-stone-800 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:w-48"
                />
              </div>
              <AdminSortControl
                options={DASHBOARD_ORDER_SORT_OPTIONS}
                sortKey={sortField}
                sortDir={sortDir}
                onChangeKey={(key) => {
                  setSortField(key);
                  setOrderPage(1);
                }}
                onChangeDir={(dir) => {
                  setSortDir(dir);
                  setOrderPage(1);
                }}
              />
              <Link
                to="/admin/don-hang"
                className="inline-flex h-9 items-center rounded-lg border border-stone-200 bg-stone-50 px-3 text-xs font-bold text-stone-700 transition-colors hover:border-brand-400 hover:text-brand-700"
              >
                Xem tất cả →
              </Link>
            </div>
          </div>

          {/* Quick Status Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-stone-100 bg-stone-50/60 px-4 py-2.5 sm:px-5">
            {(
              [
                { key: 'ALL', label: 'Tất cả' },
                { key: 'cho_xac_nhan', label: 'Chờ xác nhận' },
                { key: 'da_xac_nhan', label: 'Đã xác nhận' },
                { key: 'dang_giao', label: 'Đang giao' },
                { key: 'hoan_tat', label: 'Hoàn tất' },
              ] as const
            ).map((f) => {
              const active = orderStatusFilter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setOrderStatusFilter(f.key);
                    setOrderPage(1);
                  }}
                  className={`inline-flex h-10 sm:h-9 shrink-0 items-center justify-center rounded-full border px-3.5 text-xs font-semibold leading-none transition-colors ${
                    active
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {paginatedOrders.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-stone-500">
                Không có đơn hàng nào khớp với bộ lọc hiện tại.
              </p>
              {(orderSearch || orderStatusFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearch('');
                    setOrderStatusFilter('ALL');
                    setOrderPage(1);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:border-brand-500 hover:text-brand-700"
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Desktop/Tablet Data Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <caption className="sr-only">Danh sách đơn hàng gần đây</caption>
                  <thead>
                    <tr className="border-b border-stone-200 bg-stone-50/90 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      <SortableTh
                        label="Mã đơn"
                        sortKey="code"
                        activeKey={sortField}
                        direction={sortDir}
                        onSort={toggleSort}
                        className="sticky top-0 bg-stone-50 px-4 py-3"
                      />
                      <SortableTh
                        label="Khách hàng"
                        sortKey="customer"
                        activeKey={sortField}
                        direction={sortDir}
                        onSort={toggleSort}
                        className="sticky top-0 bg-stone-50 px-4 py-3"
                      />
                      <SortableTh
                        label="Ngày đặt"
                        sortKey="date"
                        activeKey={sortField}
                        direction={sortDir}
                        onSort={toggleSort}
                        className="sticky top-0 bg-stone-50 px-4 py-3"
                      />
                      <SortableTh
                        label="Trạng thái"
                        sortKey="status"
                        activeKey={sortField}
                        direction={sortDir}
                        onSort={toggleSort}
                        className="sticky top-0 bg-stone-50 px-4 py-3"
                      />
                      <SortableTh
                        label="Tổng tiền"
                        sortKey="total"
                        activeKey={sortField}
                        direction={sortDir}
                        onSort={toggleSort}
                        align="right"
                        className="sticky top-0 bg-stone-50 px-4 py-3"
                      />
                      <th scope="col" className="sticky top-0 w-24 bg-stone-50 px-4 py-3 text-right">
                        <span className="sr-only">Thao tác</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {paginatedOrders.map((o) => {
                      const meta = ORDER_STATUS_META[o.trang_thai];
                      const badge = STATUS_BADGE_STYLES[o.trang_thai];
                      const itemCount = getOrderItems(db, o.ma_don_hang).reduce(
                        (s, it) => s + it.so_luong,
                        0
                      );
                      return (
                        <tr
                          key={o.ma_don_hang}
                          onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
                          className="cursor-pointer transition-colors hover:bg-stone-50/90"
                        >
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <strong className="font-mono text-xs font-extrabold text-stone-900">
                              {o.ma_tra_cuu}
                            </strong>
                            <div className="text-[11px] text-stone-400 tabular-nums">
                              {itemCount} sản phẩm
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="line-clamp-1 font-semibold text-stone-900">
                              {o.ten_nguoi_nhan}
                            </div>
                            <div className="font-mono text-[11px] text-stone-500">
                              {o.so_dien_thoai_nhan}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-stone-600 tabular-nums">
                            {formatDateTime(o.ngay_dat)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.bg} ${badge.text}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
                              {meta.label}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold text-stone-900 tabular-nums">
                            {formatVND(getOrderTotal(db, o))}
                          </td>
                          <td
                            className="whitespace-nowrap px-4 py-3.5 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {o.trang_thai === 'cho_xac_nhan' && (
                                <button
                                  type="button"
                                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-brand-200 bg-brand-50 text-brand-700 transition-colors hover:bg-brand-600 hover:text-white"
                                  title="Xác nhận đơn"
                                  aria-label={`Xác nhận đơn ${o.ma_tra_cuu}`}
                                  onClick={() => updateOrderStatus(o.ma_don_hang, 'da_xac_nhan')}
                                >
                                  <Check size={14} />
                                </button>
                              )}
                              <Link
                                to={`/admin/don-hang/${o.ma_don_hang}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition-colors hover:border-brand-400 hover:text-brand-700"
                                title="Xem chi tiết đơn"
                                aria-label={`Xem chi tiết đơn ${o.ma_tra_cuu}`}
                              >
                                <Eye size={14} />
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card Alternative (< md) */}
              <div className="divide-y divide-stone-100 md:hidden">
                {paginatedOrders.map((o) => {
                  const meta = ORDER_STATUS_META[o.trang_thai];
                  const badge = STATUS_BADGE_STYLES[o.trang_thai];
                  return (
                    <dl
                      key={o.ma_don_hang}
                      onClick={() => navigate(`/admin/don-hang/${o.ma_don_hang}`)}
                      className="cursor-pointer space-y-2 p-4 text-xs transition-colors hover:bg-stone-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <dt className="sr-only">Mã đơn</dt>
                        <dd className="font-mono text-sm font-extrabold text-stone-900">
                          {o.ma_tra_cuu}
                        </dd>
                        <dd>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${badge.bg} ${badge.text}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} aria-hidden="true" />
                            {meta.label}
                          </span>
                        </dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Người nhận</dt>
                        <dd className="font-semibold text-stone-800">{o.ten_nguoi_nhan}</dd>
                      </div>
                      <div className="flex justify-between gap-2">
                        <dt className="text-stone-500">Ngày đặt</dt>
                        <dd className="text-stone-600 tabular-nums">{formatDateTime(o.ngay_dat)}</dd>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <div>
                          <dt className="sr-only">Tổng tiền</dt>
                          <dd className="text-sm font-extrabold text-brand-700 tabular-nums">
                            {formatVND(getOrderTotal(db, o))}
                          </dd>
                        </div>
                        <div
                          className="inline-flex items-center gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {o.trang_thai === 'cho_xac_nhan' && (
                            <button
                              type="button"
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand-600 px-2.5 text-xs font-bold text-white"
                              onClick={() => updateOrderStatus(o.ma_don_hang, 'da_xac_nhan')}
                            >
                              <Check size={13} /> Duyệt
                            </button>
                          )}
                          <Link
                            to={`/admin/don-hang/${o.ma_don_hang}`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 text-xs font-bold text-stone-700"
                          >
                            <Eye size={13} /> Xem
                          </Link>
                        </div>
                      </div>
                    </dl>
                  );
                })}
              </div>

              {/* Pagination Footer */}
              <nav
                aria-label="Phân trang đơn hàng gần đây"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 px-4 py-3 text-xs sm:px-5"
              >
                <span className="text-stone-500 tabular-nums">
                  Hiển thị {(safeOrderPage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safeOrderPage * PAGE_SIZE, filteredOrders.length)} /{' '}
                  {filteredOrders.length} đơn
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeOrderPage <= 1}
                    onClick={() => setOrderPage((p) => Math.max(1, p - 1))}
                    className="inline-flex h-10 sm:h-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white px-3 text-xs font-semibold leading-none text-stone-600 transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Trước
                  </button>
                  {Array.from({ length: totalOrderPages }, (_, idx) => idx + 1)
                    .slice(Math.max(0, safeOrderPage - 2), Math.min(totalOrderPages, safeOrderPage + 2))
                    .map((pageNum) => (
                      <button
                        key={pageNum}
                        type="button"
                        aria-current={pageNum === safeOrderPage ? 'page' : undefined}
                        onClick={() => setOrderPage(pageNum)}
                        className={`inline-flex h-10 sm:h-9 min-w-10 sm:min-w-9 shrink-0 items-center justify-center rounded-lg border px-2.5 text-xs font-semibold leading-none tabular-nums transition-colors ${
                          pageNum === safeOrderPage
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ))}
                  <button
                    type="button"
                    disabled={safeOrderPage >= totalOrderPages}
                    onClick={() => setOrderPage((p) => Math.min(totalOrderPages, p + 1))}
                    className="inline-flex h-10 sm:h-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white px-3 text-xs font-semibold leading-none text-stone-600 transition-colors hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    Sau
                  </button>
                </div>
              </nav>
            </>
          )}
        </div>

        {/* Right Sticky Panel: Marketing, Customers & Warehouse Quick Actions */}
        <div className="min-w-0 overflow-hidden rounded-xl border border-stone-200/90 bg-white p-4 sm:p-5 xl:col-span-4 xl:sticky xl:top-20 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="inline-flex items-center gap-1.5 text-base font-bold text-stone-900">
              <Percent size={16} className="text-brand-600" aria-hidden="true" />
              <span>Khuyến mãi &amp; Khách hàng</span>
            </h2>
          </div>

          {/* Customers OTP verification */}
          <div className="rounded-xl border border-stone-200/80 bg-stone-50/60 p-3.5">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-stone-800">
                <Users size={14} className="text-brand-600" aria-hidden="true" />
                Khách hàng xác minh OTP
              </span>
              <strong className="font-extrabold text-brand-700 tabular-nums">
                {verifiedCustomers} / {db.khach_hang.length} ({verifiedRate}%)
              </strong>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-stone-200/80">
              <div
                className="h-full rounded-full bg-brand-600 transition-all duration-500"
                style={{ width: `${verifiedRate}%` }}
              />
            </div>
          </div>

          {/* Active Promotions */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-stone-800">
                Khuyến mãi đang chạy ({activePromosList.length}/{db.khuyen_mai.length})
              </span>
              <span className="text-stone-500 tabular-nums">{discountedProducts} SP giảm giá</span>
            </div>

            {activePromosList.length === 0 ? (
              <p className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-500">
                Hiện chưa có chương trình khuyến mãi nào đang hiệu lực.
              </p>
            ) : (
              <div className="space-y-1.5">
                {activePromosList.slice(0, 4).map((km) => (
                  <Link
                    key={km.ma_khuyen_mai}
                    to={`/admin/khuyen-mai/${km.ma_khuyen_mai}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-stone-200/80 bg-white px-3 py-2 text-xs transition-colors hover:border-brand-300"
                  >
                    <span className="truncate font-semibold text-stone-800">
                      {km.ten_khuyen_mai}
                    </span>
                    <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 font-extrabold text-red-700 tabular-nums">
                      -{km.phan_tram_giam}%
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link to="/admin/quan-ly-kho" className="btn btn-outline">
            <PackagePlus size={14} aria-hidden="true" /> Quản lý kho
          </Link>
        </div>
      </section>
    </div>
  );
};
