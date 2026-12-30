import React, { useEffect, useMemo, useRef, useState } from 'react';
import '../../css/admin.css';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Percent,
  Star,
  Ticket,
  ReceiptText,
  Shield,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ConfirmDialog } from './ConfirmDialog';
import { resolveAssetUrl } from '../utils/format';

const SIDEBAR_STORAGE_KEY = 'dtfood_admin_sidebar_collapsed';

function loadSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

interface AdminNavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  badge?: number;
}

interface AdminNavGroup {
  groupLabel: string;
  items: AdminNavItem[];
}

export const AdminLayout: React.FC = () => {
  const { db, currentAdmin, logoutAdmin, toast } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(loadSidebarCollapsed);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const drawerCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const pendingOrderCount = db.don_hang.filter((d) => d.trang_thai === 'cho_xac_nhan').length;

  const toggleDesktopSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    setSidebarOpen(false);
    setAccountMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => drawerCloseBtnRef.current?.focus(), 20);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [accountMenuOpen]);

  const navGroups: AdminNavGroup[] = [
    {
      groupLabel: 'Vận hành & Đơn hàng',
      items: [
        { to: '/admin/tong-quan', label: 'Tổng quan', icon: <LayoutDashboard size={17} /> },
        {
          to: '/admin/xac-nhan-don',
          label: 'Xác nhận đơn',
          icon: <ClipboardCheck size={17} />,
          badge: pendingOrderCount,
        },
        { to: '/admin/don-hang', label: 'Đơn hàng COD', icon: <ReceiptText size={17} /> },
        { to: '/admin/quan-ly-kho', label: 'Quản lý kho', icon: <PackagePlus size={17} /> },
      ],
    },
    {
      groupLabel: 'Danh mục & Tiếp thị',
      items: [
        { to: '/admin/quan-ly-san-pham', label: 'Quản lý sản phẩm', icon: <Package size={17} /> },
        { to: '/admin/san-pham-noi-bat', label: 'Sản phẩm nổi bật', icon: <Star size={17} /> },
        { to: '/admin/quan-ly-danh-muc', label: 'Quản lý danh mục', icon: <FolderTree size={17} /> },
        { to: '/admin/khuyen-mai', label: 'Khuyến mãi', icon: <Percent size={17} /> },
        { to: '/admin/voucher', label: 'Voucher', icon: <Ticket size={17} /> },
        { to: '/admin/banner', label: 'Quản lý Banner', icon: <ImageIcon size={17} /> },
      ],
    },
    {
      groupLabel: 'Tài khoản & Dữ liệu',
      items: [
        { to: '/admin/khach-hang', label: 'Khách hàng & OTP', icon: <Users size={17} /> },
        { to: '/admin/quan-tri-vien', label: 'Quản trị viên', icon: <Shield size={17} /> },
      ],
    },
  ];

  const allItems = navGroups.flatMap((g) => g.items);
  const activeNav =
    allItems.find((item) => pathname === item.to || pathname.startsWith(`${item.to}/`)) ??
    allItems[0];

  const breadcrumbs = useMemo(() => {
    const crumbs: { label: string; to?: string }[] = [
      { label: 'Quản trị', to: '/admin/tong-quan' },
    ];
    if (!activeNav) return crumbs;
    if (pathname === activeNav.to) {
      crumbs.push({ label: activeNav.label });
      return crumbs;
    }
    crumbs.push({ label: activeNav.label, to: activeNav.to });
    const subSegment = pathname.slice(activeNav.to.length + 1);
    if (subSegment === 'them') {
      crumbs.push({ label: 'Thêm mới' });
    } else if (subSegment === 'dieu-chinh') {
      crumbs.push({ label: 'Điều chỉnh tồn kho' });
    } else if (subSegment === 'nhap-kho') {
      crumbs.push({ label: 'Nhập kho' });
    } else if (subSegment) {
      crumbs.push({ label: `Chi tiết #${subSegment}` });
    }
    return crumbs;
  }, [activeNav, pathname]);

  const dataSourceLabel = 'MySQL';

  const adminName = currentAdmin?.ten_dang_nhap || 'Admin';
  const adminInitial = adminName.charAt(0).toUpperCase();

  const renderSidebarContent = (compact = false, isDrawer = false) => (
    <div className="flex h-full flex-col bg-white text-stone-800">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-stone-200/80 ${
          compact ? 'justify-center px-2' : 'justify-between gap-3 px-4'
        }`}
      >
        <Link
          to="/admin/tong-quan"
          title="DT FOOD Admin"
          className={`flex items-center min-w-0 ${compact ? 'justify-center' : 'gap-2.5'}`}
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-brand-200/80 bg-brand-50/70 p-1">
            <img
              src={resolveAssetUrl('/images/logo/logo-128.webp')}
              alt="DT FOOD"
              className="h-full w-full object-contain"
            />
          </div>
          {!compact && (
            <div className="min-w-0">
              <strong className="block truncate text-sm font-extrabold tracking-tight text-stone-900">
                DT FOOD Admin
              </strong>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                <span className="truncate">{dataSourceLabel}</span>
              </span>
            </div>
          )}
        </Link>

        {isDrawer && (
          <button
            ref={drawerCloseBtnRef}
            type="button"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 hover:text-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
            onClick={() => setSidebarOpen(false)}
            aria-label="Đóng menu quản trị"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Grouped Navigation */}
      <nav
        className={`flex-1 space-y-5 py-4 ${
          compact ? 'overflow-visible px-2' : 'overflow-y-auto px-3'
        }`}
        aria-label="Menu quản trị"
      >
        {navGroups.map((group) => (
          <div key={group.groupLabel}>
            {!compact ? (
              <div className="mb-1.5 px-2.5 text-[10.5px] font-bold uppercase tracking-wider text-stone-400">
                {group.groupLabel}
              </div>
            ) : (
              <div className="mx-auto mb-2 h-px w-6 bg-stone-200" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={compact ? item.label : undefined}
                  className={({ isActive }) =>
                    `group relative flex h-11 md:h-10 items-center rounded-lg border text-[13px] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
                      compact ? 'justify-center px-0' : 'gap-2.5 px-3'
                    } ${
                      isActive
                        ? 'border-brand-200/80 bg-brand-50 text-brand-700 before:absolute before:left-0 before:inset-y-1.5 before:w-1 before:rounded-r-full before:bg-brand-600'
                        : 'border-transparent text-stone-600 hover:bg-stone-100/80 hover:text-stone-900'
                    }`
                  }
                >
                  <span className="shrink-0" aria-hidden="true">
                    {item.icon}
                  </span>
                  {!compact && <span className="truncate flex-1">{item.label}</span>}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-amber-500 font-bold leading-none text-white tabular-nums ${
                        compact
                          ? 'absolute top-1 right-1 h-4 min-w-[16px] px-1 text-[10px]'
                          : 'ml-auto h-5 min-w-[20px] px-1.5 text-[11px]'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                  {compact && (
                    <span
                      role="tooltip"
                      className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
                    >
                      {item.label}
                      {item.badge !== undefined && item.badge > 0 ? ` (${item.badge})` : ''}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer User & Quick Links */}
      <div className={`shrink-0 space-y-2 border-t border-stone-200/80 ${compact ? 'p-2' : 'p-3'}`}>
        <Link
          to="/"
          aria-label="Xem cửa hàng"
          className={`group relative flex h-11 md:h-9 w-full shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-xs font-semibold leading-none text-stone-700 transition-colors hover:border-brand-400 hover:bg-brand-50/40 hover:text-brand-700 ${
            compact ? 'px-0' : 'gap-2 px-3'
          }`}
        >
          <Store size={15} aria-hidden="true" />
          {!compact && (
            <>
              <span>Xem cửa hàng</span>
              <ExternalLink size={12} className="text-stone-400" aria-hidden="true" />
            </>
          )}
          {compact && (
            <span
              role="tooltip"
              className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              Xem cửa hàng
            </span>
          )}
        </Link>

        <button
          type="button"
          aria-label="Đăng xuất quản trị"
          className={`group relative flex h-11 md:h-9 w-full shrink-0 items-center justify-center rounded-lg border border-red-200/80 bg-red-50/60 text-xs font-semibold leading-none text-red-700 transition-colors hover:border-red-600 hover:bg-red-600 hover:text-white ${
            compact ? 'px-0' : 'gap-2 px-3'
          }`}
          onClick={() => setConfirmLogout(true)}
        >
          <LogOut size={15} aria-hidden="true" />
          {!compact && <span className="truncate">Đăng xuất</span>}
          {compact && (
            <span
              role="tooltip"
              className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              Đăng xuất ({adminName})
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="admin-shell flex min-h-screen bg-[#f6f7f5] text-stone-900">
      {/* Tablet (md: 768px–1023px) Icon-Only Sidebar */}
      <aside className="hidden md:block lg:hidden sticky top-0 z-40 h-screen w-16 shrink-0 border-r border-stone-200/90">
        {renderSidebarContent(true, false)}
      </aside>

      {/* Desktop (lg+: 1024px+) Collapsible Sidebar with persisted preference */}
      <aside
        className={`hidden lg:block sticky top-0 z-40 h-screen shrink-0 border-r border-stone-200/90 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile (< md: 320px–767px) Off-Canvas Drawer */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Menu quản trị"
        >
          <div
            className="fixed inset-0 bg-stone-950/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 z-10 w-72 max-w-[85vw] shadow-xl">
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Content Area — Synchronized width, zero horizontal overflow */}
      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 sm:gap-3 border-b border-stone-200/90 bg-white/95 px-3 sm:px-6 backdrop-blur">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {/* Mobile Drawer Trigger (44px touch target) */}
            <button
              type="button"
              className="inline-flex h-11 min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 md:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-expanded={sidebarOpen}
              aria-label="Mở menu quản trị"
            >
              <Menu size={18} aria-hidden="true" />
              <span className="hidden xs:inline">Menu</span>
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
              onClick={toggleDesktopSidebar}
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}
              title={sidebarCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
            >
              {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>

            {/* Breadcrumbs + Active Page Title */}
            <div className="min-w-0">
              <nav
                aria-label="Breadcrumb"
                className="hidden sm:flex items-center gap-1.5 text-[11px] font-medium text-stone-400"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && <span aria-hidden="true">/</span>}
                    {crumb.to ? (
                      <Link to={crumb.to} className="truncate hover:text-brand-700 transition-colors">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="truncate font-semibold text-stone-600">{crumb.label}</span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
              <strong className="block truncate text-sm sm:text-[15px] font-extrabold text-stone-900 leading-tight">
                {activeNav?.label || 'Quản trị hệ thống'}
              </strong>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Account Dropdown Menu */}
            <div className="relative" ref={accountMenuRef}>
              <button
                type="button"
                onClick={() => setAccountMenuOpen((o) => !o)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label="Menu tài khoản quản trị"
                className="inline-flex h-11 md:h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-brand-200/80 bg-brand-50 px-3 text-xs font-bold leading-none text-brand-700 transition-colors hover:bg-brand-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-brand-600 text-[10px] font-extrabold text-white">
                  {adminInitial}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{adminName}</span>
                <ChevronDown
                  size={13}
                  className={`transition-transform duration-150 ${accountMenuOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Tùy chọn tài khoản"
                  className="absolute right-0 top-[calc(100%+6px)] z-50 w-56 rounded-xl border border-stone-200 bg-white p-1.5 shadow-lg"
                >
                  <div className="border-b border-stone-100 px-3 py-2">
                    <div className="truncate text-xs font-bold text-stone-900">{adminName}</div>
                    <div className="text-[11px] text-stone-500">Nguồn: {dataSourceLabel}</div>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-brand-700"
                    >
                      <Store size={14} aria-hidden="true" />
                      <span>Xem trang cửa hàng</span>
                    </Link>
                    <Link
                      to="/admin/quan-tri-vien"
                      role="menuitem"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 hover:text-brand-700"
                    >
                      <Shield size={14} aria-hidden="true" />
                      <span>Tài khoản quản trị</span>
                    </Link>
                  </div>
                  <div className="border-t border-stone-100 pt-1">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setConfirmLogout(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <LogOut size={14} aria-hidden="true" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-screen-2xl">
            <Outlet />
          </div>
        </main>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 left-4 sm:left-auto z-[1200] rounded-xl border border-stone-700 bg-stone-900 px-4 py-3 text-center sm:text-left text-xs font-semibold text-white shadow-lg"
        >
          {toast}
        </div>
      )}

      <ConfirmDialog
        open={confirmLogout}
        title="Đăng xuất quản trị?"
        description={
          <>
            Bạn có chắc chắn muốn đăng xuất khỏi tài khoản <strong>{adminName}</strong> không?
          </>
        }
        confirmLabel="Đăng xuất"
        onConfirm={async () => {
          setConfirmLogout(false);
          if ((await logoutAdmin()).ok) navigate('/admin/dang-nhap');
        }}
        onCancel={() => setConfirmLogout(false)}
      />
    </div>
  );
};
