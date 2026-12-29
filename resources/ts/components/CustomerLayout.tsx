import { ProductSearch } from './ProductSearch';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  RotateCcw,
  Database,
  Factory,
  Headphones,
  Info,
  LayoutGrid,
  Leaf,
  Mail,
  MapPin,
  PackageSearch,
  Percent,
  Phone,
  Search,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Tag,
  User,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  PRICE_PRESETS,
  PriceRangeSlider,
  parsePriceRange,
  serializePriceRange,
} from './PriceRangeSlider';
import { getProductVariants, productBelongsToCategory, resolveAssetUrl } from '../utils/format';
import { SearchBarWithSuggestions } from './SearchBarWithSuggestions';

const SEARCH_STORAGE_KEY = 'dt_search_query';

export const CustomerLayout: React.FC = () => {
  const { db, loading, loadError, cartCount, currentCustomer, settings, toast, refresh } =
    useStore();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [query, setQuery] = useState(() => {
    if (pathname !== '/tim-kiem') return '';
    const qFromUrl = new URLSearchParams(search).get('q');
    if (qFromUrl !== null) return qFromUrl;
    try {
      return sessionStorage.getItem(SEARCH_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  useEffect(() => {
    if (pathname === '/tim-kiem') {
      const qFromUrl = new URLSearchParams(search).get('q') ?? '';
      setQuery(qFromUrl);
      try {
        if (qFromUrl) sessionStorage.setItem(SEARCH_STORAGE_KEY, qFromUrl);
        else sessionStorage.removeItem(SEARCH_STORAGE_KEY);
      } catch {
        // Bỏ qua nếu trình duyệt chặn sessionStorage
      }
    } else {
      setQuery('');
      setMobileSearchOpen(false);
      try {
        sessionStorage.removeItem(SEARCH_STORAGE_KEY);
      } catch {
        // Bỏ qua nếu trình duyệt chặn sessionStorage
      }
    }
  }, [pathname, search]);

  const isSubPage = pathname !== '/';
  const hideProductSidebar =
    pathname.startsWith('/thong-tin-khach-hang') ||
    pathname.startsWith('/san-pham') ||
    pathname.startsWith('/gioi-thieu') ||
    pathname.startsWith('/lien-he') ||
    pathname.startsWith('/chinh-sach-bao-mat') ||
    pathname.startsWith('/dieu-khoan-su-dung') ||
    pathname.startsWith('/thanh-toan') ||
    pathname.startsWith('/gio-hang') ||
    pathname.startsWith('/tra-cuu-don-hang') ||
    pathname.startsWith('/dang-nhap') ||
    pathname.startsWith('/dang-ky') ||
    pathname.startsWith('/quen-mat-khau');

  const currentParams = useMemo(() => new URLSearchParams(search), [search]);
  const activeCategoryParam =
    pathname === '/' || pathname === '/tim-kiem' ? currentParams.get('danh_muc') : null;
  const isFilterPage = pathname === '/' || pathname === '/tim-kiem';
  const sidebarCat = isFilterPage ? currentParams.get('danh_muc') || 'ALL' : 'ALL';
  const sidebarBrandsSelected = useMemo(() => {
    if (!isFilterPage) return [] as string[];
    const raw = currentParams.get('thuong_hieu');
    return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  }, [isFilterPage, currentParams]);
  const [sidebarPriceMin, sidebarPriceMax] = useMemo(
    () => (isFilterPage ? parsePriceRange(currentParams.get('gia')) : parsePriceRange(null)),
    [isFilterPage, currentParams]
  );
  const sidebarPriceSerialized = serializePriceRange(sidebarPriceMin, sidebarPriceMax);
  const sidebarSugarFree = isFilterPage && currentParams.get('khong_duong') === '1';
  const sidebarPromo = isFilterPage && currentParams.get('khuyen_mai') === '1';

  const isAllProductsActive =
    pathname === '/' &&
    !activeCategoryParam &&
    !currentParams.get('khong_duong') &&
    !currentParams.get('khuyen_mai');

  const updateSidebarFilter = (key: string, value: string, shouldScroll = true) => {
    const targetPath = pathname === '/tim-kiem' ? '/tim-kiem' : '/';
    const next = isFilterPage ? new URLSearchParams(search) : new URLSearchParams();
    next.delete('scroll');
    if (!value || value === 'ALL' || value === 'default') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    const qs = next.toString();
    navigate(qs ? `${targetPath}?${qs}` : targetPath, {
      replace: pathname === targetPath,
      state: shouldScroll ? { scrollToFilter: Date.now() } : undefined,
    });
  };

  const toggleSidebarFlag = (key: 'khong_duong' | 'khuyen_mai') => {
    const isChecked = isFilterPage && currentParams.get(key) === '1';
    updateSidebarFilter(key, isChecked ? '' : '1');
  };

  const toggleSidebarBrand = (brand: string) => {
    const nextList = sidebarBrandsSelected.includes(brand)
      ? sidebarBrandsSelected.filter((b) => b !== brand)
      : [...sidebarBrandsSelected, brand];
    updateSidebarFilter('thuong_hieu', nextList.join(','));
  };

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  const submitSearch = (trimmed: string) => {
    setQuery(trimmed);
    setMobileSearchOpen(false);
    try {
      if (trimmed) sessionStorage.setItem(SEARCH_STORAGE_KEY, trimmed);
      else sessionStorage.removeItem(SEARCH_STORAGE_KEY);
    } catch {
      // Bỏ qua nếu trình duyệt chặn sessionStorage
    }
    navigate(trimmed ? `/tim-kiem?q=${encodeURIComponent(trimmed)}` : '/tim-kiem');
  };

  const { activeTotalCount, categoryCountMap, sidebarBrands, brandCountMap } = useMemo(() => {
    const visibleItems = db.san_pham
      .filter((p) => p.hien_thi === 1)
      .flatMap((p) =>
        getProductVariants(db, p.ma_san_pham, true).map((variant) => ({ product: p, variant }))
      );
    const map: Record<number, number> = {};
    for (const cat of db.danh_muc) {
      map[cat.ma_danh_muc] = visibleItems.filter(({ product }) =>
        productBelongsToCategory(db, product, cat.ma_danh_muc)
      ).length;
    }
    const bCounts: Record<string, number> = {};
    for (const { product } of visibleItems) {
      if (!product.thuong_hieu) continue;
      bCounts[product.thuong_hieu] = (bCounts[product.thuong_hieu] ?? 0) + 1;
    }
    const brands = Object.keys(bCounts);
    return {
      activeTotalCount: visibleItems.length,
      categoryCountMap: map,
      sidebarBrands: brands,
      brandCountMap: bCounts,
    };
  }, [db]);

  const hasSidebarActiveFilters =
    isFilterPage &&
    (sidebarCat !== 'ALL' ||
      sidebarBrandsSelected.length > 0 ||
      Boolean(sidebarPriceSerialized) ||
      sidebarSugarFree ||
      sidebarPromo);

  const handleResetSidebarFilters = () => {
    const targetPath = pathname === '/tim-kiem' ? '/tim-kiem' : '/';
    const next = new URLSearchParams();
    if (pathname === '/tim-kiem') {
      const rawQ = currentParams.get('q');
      if (rawQ) next.set('q', rawQ);
    }
    const qs = next.toString();
    navigate(qs ? `${targetPath}?${qs}` : targetPath, {
      replace: pathname === targetPath,
      state: { scrollToFilter: Date.now() },
    });
  };

  const accountUrl = currentCustomer ? '/thong-tin-khach-hang/thong-tin-ca-nhan' : '/dang-nhap';

  const renderSidebarContent = () => (
    <div className="flex flex-col divide-y divide-stone-100">
      {/* Danh mục */}
      <div className="p-4">
        <div className="flex items-center gap-2 px-1 pb-3 text-xs font-extrabold uppercase tracking-wider text-stone-600">
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <LayoutGrid size={14} />
          </span>
          <span>Danh mục sản phẩm</span>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Danh sách danh mục">
          <button
            type="button"
            onClick={() => updateSidebarFilter('danh_muc', 'ALL')}
            className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
              isAllProductsActive || (pathname === '/tim-kiem' && sidebarCat === 'ALL')
                ? 'bg-brand-600 font-bold text-white'
                : 'text-stone-700 hover:bg-stone-50 hover:text-brand-700'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Sparkles size={15} />
              <span>Tất cả sản phẩm</span>
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                isAllProductsActive || (pathname === '/tim-kiem' && sidebarCat === 'ALL')
                  ? 'bg-white/20 text-white'
                  : 'bg-stone-100 text-stone-500'
              }`}
            >
              {activeTotalCount}
            </span>
          </button>

          {db.danh_muc.map((cat) => {
            const active = activeCategoryParam === String(cat.ma_danh_muc);
            return (
              <button
                key={cat.ma_danh_muc}
                type="button"
                onClick={() => updateSidebarFilter('danh_muc', String(cat.ma_danh_muc))}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-brand-600 font-bold text-white'
                    : 'text-stone-700 hover:bg-stone-50 hover:text-brand-700'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Tag size={15} />
                  <span>{cat.ten_danh_muc}</span>
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-xs font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-stone-100 text-stone-500'
                  }`}
                >
                  {categoryCountMap[cat.ma_danh_muc] ?? 0}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bộ lọc sản phẩm tinh gọn */}
      <div className="flex flex-col gap-4 p-4">
        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-stone-600">
            <SlidersHorizontal size={13.5} className="text-brand-600" />
            <span>Bộ lọc tìm kiếm</span>
          </span>
          {hasSidebarActiveFilters && (
            <button
              type="button"
              onClick={handleResetSidebarFilters}
              className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:underline"
            >
              <RotateCcw size={12} />
              <span>Đặt lại</span>
            </button>
          )}
        </div>

        {/* Thương hiệu */}
        <div className="flex flex-col gap-1.5">
          <span className="px-1 text-[13.5px] font-bold text-stone-800">Thương hiệu</span>
          <div className="flex flex-col gap-0.5">
            {sidebarBrands.map((b) => {
              const checked = sidebarBrandsSelected.includes(b);
              return (
                <button
                  key={b}
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  onClick={() => toggleSidebarBrand(b)}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13.5px] font-semibold transition-colors ${
                    checked
                      ? 'bg-brand-50 font-bold text-brand-700'
                      : 'text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                        checked
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-stone-300 bg-white'
                      }`}
                    >
                      {checked && <Check size={11} strokeWidth={3} />}
                    </span>
                    <span>{b}</span>
                  </span>
                  <span className="text-xs font-semibold text-stone-400">
                    {brandCountMap[b] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Khoảng giá */}
        <div className="flex flex-col gap-2.5 border-t border-stone-100 pt-3.5">
          <div className="flex items-center justify-between px-1">
            <span className="text-[13.5px] font-bold text-stone-800">Khoảng giá</span>
            {sidebarPriceSerialized && (
              <button
                type="button"
                onClick={() => updateSidebarFilter('gia', 'ALL')}
                className="text-xs font-bold text-red-600 hover:underline"
              >
                Mặc định
              </button>
            )}
          </div>

          <div
            className="grid grid-cols-2 gap-1.5"
            role="radiogroup"
            aria-label="Chọn nhanh khoảng giá"
          >
            {PRICE_PRESETS.map((preset) => {
              const selected = sidebarPriceSerialized === preset.value;
              return (
                <button
                  key={preset.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() =>
                    updateSidebarFilter('gia', selected ? 'ALL' : preset.value)
                  }
                  className={`rounded-lg border px-2 py-2 text-center text-xs font-bold transition-colors ${
                    selected
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-stone-200 bg-stone-50/80 text-stone-700 hover:border-brand-400 hover:bg-white'
                  }`}
                >
                  {preset.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="pt-0.5">
            <PriceRangeSlider
              compact
              min={sidebarPriceMin}
              max={sidebarPriceMax}
              onChange={(nextMin, nextMax) =>
                updateSidebarFilter('gia', serializePriceRange(nextMin, nextMax), false)
              }
              onCommit={(nextMin, nextMax) =>
                updateSidebarFilter('gia', serializePriceRange(nextMin, nextMax), true)
              }
            />
          </div>
        </div>

        {/* Ưu đãi & Đặc tính */}
        <div className="flex flex-col gap-2 border-t border-stone-100 pt-3.5">
          <span className="px-1 text-[13.5px] font-bold text-stone-800">Đặc tính &amp; Ưu đãi</span>
          <div className="flex flex-col gap-1.5">
            <button
              type="button"
              aria-pressed={sidebarSugarFree}
              onClick={() => toggleSidebarFlag('khong_duong')}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-[13px] font-bold transition-colors ${
                sidebarSugarFree
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-brand-400'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Leaf size={14} className="shrink-0 text-brand-600" />
                <span>Không đường (ăn kiêng)</span>
              </span>
              {sidebarSugarFree && <Check size={14} strokeWidth={2.8} className="text-brand-600" />}
            </button>

            <button
              type="button"
              aria-pressed={sidebarPromo}
              onClick={() => toggleSidebarFlag('khuyen_mai')}
              className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-[13px] font-bold transition-colors ${
                sidebarPromo
                  ? 'border-brand-600 bg-brand-50 text-brand-700'
                  : 'border-stone-200 bg-white text-stone-700 hover:border-brand-400'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <Percent size={14} className="shrink-0 text-red-500" />
                <span>Đang khuyến mãi</span>
              </span>
              {sidebarPromo && <Check size={14} strokeWidth={2.8} className="text-brand-600" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mua theo nhu cầu */}
      {/* <div className="p-4 flex flex-col gap-2.5">
        <span className="px-1 text-xs font-extrabold uppercase tracking-wider text-stone-600">
          Mua theo nhu cầu
        </span>
        <div className="flex flex-wrap gap-1.5">
          <Link
            to="/tim-kiem?q=đông%20trùng"
            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[12.5px] font-semibold text-stone-700 hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            Cho người lớn
          </Link>
          <Link
            to="/tim-kiem?q=trẻ%20em"
            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[12.5px] font-semibold text-stone-700 hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            Cho trẻ em
          </Link>
          <Link
            to="/?scroll=san-pham"
            state={{ scrollToProducts: Date.now() }}
            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[12.5px] font-semibold text-stone-700 hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            Cho cả gia đình
          </Link>
          <Link
            to="/?khong_duong=1"
            state={{ scrollToProducts: Date.now() }}
            className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[12.5px] font-semibold text-stone-700 hover:border-brand-600 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            Ít đường &amp; ăn kiêng
          </Link>
        </div>
      </div> */}

      {/* Thông tin & Hỗ trợ */}
      <div className="p-4 flex flex-col gap-2">
        <span className="px-1 text-xs font-extrabold uppercase tracking-wider text-stone-600">
          Thông tin &amp; Hỗ trợ
        </span>
        <nav className="flex flex-col gap-1">
          <Link
            to="/gioi-thieu"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            <Info size={15} className="text-brand-600 shrink-0" />
            <span>Giới thiệu DT FOOD</span>
          </Link>
          <Link
            to="/gioi-thieu/nha-may-yen-sao"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            <Factory size={15} className="text-brand-600 shrink-0" />
            <span>Nhà máy Yến sào</span>
          </Link>
          <Link
            to="/tra-cuu-don-hang"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            <PackageSearch size={15} className="text-brand-600 shrink-0" />
            <span>Tra cứu đơn hàng</span>
          </Link>
          <Link
            to="/lien-he"
            className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold text-stone-700 hover:bg-brand-50 hover:text-brand-700 transition-colors"
          >
            <Headphones size={15} className="text-brand-600 shrink-0" />
            <span>Liên hệ &amp; Tư vấn</span>
          </Link>
        </nav>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f5] text-stone-900">
      {/* Top Corporate Bar (Desktop) */}
      <div className="hidden md:block bg-brand-800 text-white/90 border-b border-brand-900">
        <div className="mx-auto flex max-w-[1520px] items-center justify-between px-5 py-1.5 text-xs">
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-semibold text-gold-200">
              <ShieldCheck size={13} />
              CÔNG TY CỔ PHẦN DT FOOD (DT GROUP KHÁNH HÒA)
            </span>
          </div>
          <nav className="flex items-center gap-5 font-medium" aria-label="Liên kết nhanh">
            <Link to="/gioi-thieu/nha-may-yen-sao" className="hover:text-gold-200 transition-colors inline-flex items-center gap-1">
              <Factory size={12} /> Nhà máy Yến sào
            </Link>
            <Link to="/gioi-thieu" className="hover:text-gold-200 transition-colors">
              Giới thiệu
            </Link>
            <Link to="/tra-cuu-don-hang" className="hover:text-gold-200 transition-colors inline-flex items-center gap-1">
              <PackageSearch size={12} /> Tra cứu đơn
            </Link>
            <Link to="/lien-he" className="hover:text-gold-200 transition-colors inline-flex items-center gap-1">
              <Phone size={12} /> {settings.hotline}
            </Link>
          </nav>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="dt-header sticky top-0 z-50 bg-white/95 bg-none backdrop-blur-md border-b border-stone-200/90 shadow-xs">
        <div className="mx-auto flex max-w-[1520px] items-center justify-between gap-3 px-3.5 md:px-5 h-16">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-200 bg-brand-50/70 p-1 overflow-hidden transition-colors group-hover:border-brand-600">
              <img
                src={resolveAssetUrl('/images/logo.png')}
                alt="Siêu thị DT"
                className="h-full w-full object-contain"
              />
            </span>
            <span className="flex flex-col leading-tight">
              <strong className="text-[15px] md:text-base font-extrabold tracking-tight text-brand-700">
                Siêu thị DT
              </strong>
              <span className="text-[11px] font-medium text-stone-500 hidden sm:inline">
                Yến sào &amp; Rong nho Khánh Hòa
              </span>
            </span>
          </Link>

          {/* Desktop Search Form with Live Suggestions */}
          <SearchBarWithSuggestions
            db={db}
            query={query}
            onQueryChange={setQuery}
            onSubmitSearch={submitSearch}
            variant="desktop"
          />
          {/* Desktop Search Form */}
          <ProductSearch query={query} setQuery={setQuery} onSearch={handleSearch} />

          {/* Right Header Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label={mobileSearchOpen ? 'Đóng tìm kiếm' : 'Mở tìm kiếm'}
              className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-700 hover:border-brand-600 hover:text-brand-600 transition-colors"
            >
              {mobileSearchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            <Link
              to="/gio-hang"
              aria-label="Giỏ hàng"
              className="relative inline-flex h-10 items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-800 hover:border-brand-600 hover:bg-brand-50/60 hover:text-brand-700 transition-colors"
            >
              <ShoppingCart size={17} className="text-brand-600" />
              <span className="hidden sm:inline">Giỏ hàng</span>
              {cartCount > 0 && (
                <span className="inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-extrabold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            <Link
              to={accountUrl}
              aria-label="Tài khoản"
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors ${
                currentCustomer
                  ? 'border-brand-200 bg-brand-50 text-brand-700 hover:border-brand-600'
                  : 'border-brand-600 bg-brand-600 text-white hover:bg-brand-700'
              }`}
            >
              <User size={17} />
              <span className="hidden sm:inline max-w-[130px] truncate">
                {currentCustomer
                  ? currentCustomer.ho_ten || currentCustomer.so_dien_thoai
                  : 'Đăng nhập'}
              </span>
            </Link>
          </div>
        </div>

        {/* Mobile Expandable Search Bar with Live Suggestions */}
        {mobileSearchOpen && (
          <div className="md:hidden border-t border-stone-200 bg-white px-3.5 py-2.5">
            <SearchBarWithSuggestions
              db={db}
              query={query}
              onQueryChange={setQuery}
              onSubmitSearch={submitSearch}
              onAfterNavigate={() => setMobileSearchOpen(false)}
              placeholder="Bạn muốn tìm sản phẩm gì?"
              submitLabel="Tìm"
              autoFocus
              variant="mobile"
            />
            <ProductSearch mobile query={query} setQuery={setQuery} onSearch={handleSearch} />
          </div>
        )}
      </header>

      {/* Main Content Shell */}
      <div className={`dt-shell flex-1 ${hideProductSidebar ? 'dt-shell-no-sidebar' : ''}`}>
        {!hideProductSidebar && (
          <aside className="dt-sidebar p-0 rounded-2xl border border-stone-200/90 bg-white shadow-xs">
            {renderSidebarContent()}
          </aside>
        )}

        <main className="dt-main flex-1 min-w-0">
          {loading ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center shadow-xs">
              <Database size={28} className="mx-auto mb-2.5 text-brand-600 animate-pulse" />
              <div className="font-bold text-stone-800">Đang tải dữ liệu cửa hàng...</div>
            </div>
          ) : loadError ? (
            <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
              <h3 className="mt-0 text-lg font-bold text-red-700">Không thể tải dữ liệu</h3>
              <p className="text-sm text-stone-600 my-2">{loadError}</p>
              <button
                type="button"
                className="btn btn-primary mt-2"
                onClick={() => void refresh()}
              >
                Thử tải lại
              </button>
            </div>
          ) : (
            <>
              {isSubPage && hideProductSidebar && (
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-brand-600 hover:text-brand-700 transition-colors shadow-xs"
                  >
                    <ArrowLeft size={14} /> Quay lại
                  </button>
                  <Link
                    to="/"
                    className="text-xs font-semibold text-stone-500 hover:text-brand-600 transition-colors"
                  >
                    Về trang chủ
                  </Link>
                </div>
              )}
              <Outlet />
            </>
          )}

          {/* Corporate 4-Column Footer */}
          <footer className="mt-3 rounded-2xl border border-stone-200/90 bg-white p-6 md:p-8 shadow-xs">
            <div className="grid grid-cols-1 gap-7 pb-6 border-b border-stone-200 sm:grid-cols-2 lg:grid-cols-12 text-sm">
              <div className="lg:col-span-4 flex flex-col gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-100 bg-brand-50 p-1">
                    <img
                      src={resolveAssetUrl('/images/logo.png')}
                      alt="DT FOOD"
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <div>
                    <strong className="block text-base font-extrabold text-brand-700">
                      Siêu thị DT — DT FOOD
                    </strong>
                    <span className="text-xs text-stone-500">Thuộc hệ sinh thái DT GROUP</span>
                  </div>
                </div>
                <p className="m-0 text-xs leading-relaxed text-stone-600">
                  Đơn vị tiên phong sản xuất &amp; phân phối Yến sào chưng sẵn <strong>DTNest</strong>,{' '}
                  <strong>KhaNest</strong> và Rong nho biển <strong>Okinawa</strong> Khánh Hòa theo dây
                  chuyền khép kín.
                </p>
              </div>

              <div className="lg:col-span-2 flex flex-col gap-2.5">
                <strong className="text-xs font-extrabold uppercase tracking-wider text-stone-800">
                  Mua sắm
                </strong>
                <div className="flex flex-col gap-2 text-xs font-medium text-stone-600">
                  <Link
                    to="/?scroll=san-pham"
                    state={{ scrollToProducts: Date.now() }}
                    className="hover:text-brand-600 transition-colors"
                  >
                    Tất cả sản phẩm
                  </Link>
                  <Link to="/?danh_muc=1" className="hover:text-brand-600 transition-colors">
                    Yến sào Khánh Hòa
                  </Link>
                  <Link to="/?danh_muc=2" className="hover:text-brand-600 transition-colors">
                    Rong nho Okinawa
                  </Link>
                  <Link to="/?khuyen_mai=1" className="hover:text-brand-600 transition-colors">
                    Sản phẩm khuyến mãi
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-3 flex flex-col gap-2.5">
                <strong className="text-xs font-extrabold uppercase tracking-wider text-stone-800">
                  Doanh nghiệp &amp; Hỗ trợ
                </strong>
                <div className="flex flex-col gap-2 text-xs font-medium text-stone-600">
                  <Link to="/gioi-thieu" className="hover:text-brand-600 transition-colors">
                    Giới thiệu DT FOOD
                  </Link>
                  <Link to="/gioi-thieu/nha-may-yen-sao" className="hover:text-brand-600 transition-colors">
                    Nhà máy Yến sào Duy Trang
                  </Link>
                  <Link to="/tra-cuu-don-hang" className="hover:text-brand-600 transition-colors">
                    Tra cứu đơn hàng
                  </Link>
                  <Link to="/chinh-sach-bao-mat" className="hover:text-brand-600 transition-colors">
                    Chính sách bảo mật &amp; Điều khoản
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-3 flex flex-col gap-2.5">
                <strong className="text-xs font-extrabold uppercase tracking-wider text-stone-800">
                  Liên hệ chính thức
                </strong>
                <div className="flex flex-col gap-2 text-xs text-stone-600">
                  <span className="flex items-start gap-2">
                    <Phone size={14} className="text-brand-600 shrink-0 mt-0.5" />
                    <span>
                      Hotline: <strong className="text-stone-900">{settings.hotline}</strong>
                    </span>
                  </span>
                  <span className="flex items-start gap-2">
                    <Mail size={14} className="text-brand-600 shrink-0 mt-0.5" />
                    <span>{settings.email}</span>
                  </span>
                  <span className="flex items-start gap-2">
                    <MapPin size={14} className="text-brand-600 shrink-0 mt-0.5" />
                    <span>{settings.address}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
              <span>© 2026 Siêu thị DT — Công Ty Cổ Phần DT FOOD (GPKD: 4201794039)</span>
              <div className="flex items-center gap-4">
                <Link to="/admin/dang-nhap" className="hover:text-brand-600 font-medium transition-colors">
                  Cổng Quản trị
                </Link>
                <span>Yến sào &amp; Rong nho Khánh Hòa</span>
              </div>
            </div>
          </footer>

        </main>
      </div>


      {toast && <div className="toast">{toast}</div>}
    </div>
  );
};
