import { searchProducts } from '../utils/searchProducts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { PackageSearch, RotateCcw, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
import {
  ProductFilterBar,
  type OtherFilterKey,
  type SortOptionValue,
} from '../components/ProductFilterBar';
import { matchesPriceRange, parsePriceRange } from '../components/PriceRangeSlider';
import {
  getEffectiveVariantPrice,
  getFilterScrollOffset,
  getProductBestDiscount,
  productBelongsToCategory,
} from '../utils/format';
import { searchCatalogVariants } from '../utils/search';
import { QuyCach, SanPham } from '../types';

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const { db } = useStore();
  const filterBarRef = useRef<HTMLDivElement | null>(null);
  const rawQuery = (searchParams.get('q') ?? '').trim();

  const catFilter = searchParams.get('danh_muc') || 'ALL';
  const brandFilters = useMemo(() => {
    const raw = searchParams.get('thuong_hieu');
    return raw ? raw.split(',').map((s) => s.trim()).filter(Boolean) : [];
  }, [searchParams]);
  const priceFilter = searchParams.get('gia') || 'ALL';
  const otherFilters = useMemo<OtherFilterKey[]>(() => {
    const list: OtherFilterKey[] = [];
    if (searchParams.get('khong_duong') === '1') list.push('sugar_free');
    if (searchParams.get('khuyen_mai') === '1') list.push('promo');
    return list;
  }, [searchParams]);
  const rawSort = searchParams.get('sap_xep');
  const sortBy: SortOptionValue =
    rawSort === 'price_asc' || rawSort === 'price_desc' || rawSort === 'discount'
      ? rawSort
      : 'default';

  const [visibleCount, setVisibleCount] = useState(12);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const updateFilterParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'ALL' || value === 'default') {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const toggleBrandFilter = (brand: string) => {
    const nextList = brandFilters.includes(brand)
      ? brandFilters.filter((b) => b !== brand)
      : [...brandFilters, brand];
    updateFilterParam('thuong_hieu', nextList.join(','));
  };

  const toggleOtherFilter = (key: OtherFilterKey) => {
    const next = new URLSearchParams(searchParams);
    const paramKey = key === 'sugar_free' ? 'khong_duong' : 'khuyen_mai';
    if (next.get(paramKey) === '1') {
      next.delete(paramKey);
    } else {
      next.set(paramKey, '1');
    }
    setSearchParams(next, { replace: true });
  };

  const hasActiveFilters =
    catFilter !== 'ALL' ||
    brandFilters.length > 0 ||
    priceFilter !== 'ALL' ||
    otherFilters.length > 0 ||
    sortBy !== 'default';

  const handleClearFilters = () => {
    const next = new URLSearchParams();
    const currentQ = searchParams.get('q');
    if (currentQ) next.set('q', currentQ);
    setSearchParams(next, { replace: true });
  };

  const baseResults = useMemo(
    () =>
      searchCatalogVariants(db, rawQuery).map(({ product, variant }) => ({
        product,
        variant,
      })),
    [db, rawQuery]
  );
  const baseResults = useMemo(() => searchProducts(db, rawQuery), [db, rawQuery]);

  const results = useMemo(() => {
    const [priceMin, priceMax] = parsePriceRange(priceFilter);

    const entries: {
      product: SanPham;
      variant: QuyCach;
      finalPrice: number;
      discountPercent: number;
    }[] = [];

    for (const { product: p, variant: v } of baseResults) {
      if (catFilter !== 'ALL' && !productBelongsToCategory(db, p, Number(catFilter))) continue;
      if (brandFilters.length > 0 && (!p.thuong_hieu || !brandFilters.includes(p.thuong_hieu))) {
        continue;
      }
      if (otherFilters.includes('sugar_free') && p.khong_duong !== 1) continue;
      const promo = getProductBestDiscount(db, p.ma_san_pham);
      if (otherFilters.includes('promo') && !promo) continue;

      const finalPrice = getEffectiveVariantPrice(db, v.ma_quy_cach, v.gia_ban).finalPrice;
      if (!matchesPriceRange(finalPrice, priceMin, priceMax)) continue;

      entries.push({
        product: p,
        variant: v,
        finalPrice,
        discountPercent: promo?.phan_tram_giam ?? 0,
      });
    }

    if (sortBy === 'price_asc') {
      entries.sort((a, b) => a.finalPrice - b.finalPrice);
    } else if (sortBy === 'price_desc') {
      entries.sort((a, b) => b.finalPrice - a.finalPrice);
    } else if (sortBy === 'discount') {
      entries.sort((a, b) => b.discountPercent - a.discountPercent);
    }

    return entries;
  }, [db, baseResults, catFilter, brandFilters, priceFilter, otherFilters, sortBy]);

  useEffect(() => {
    setVisibleCount(12);
  }, [searchParams]);

  useEffect(() => {
    const locState = location.state as { scrollToFilter?: unknown } | null;
    if (!locState?.scrollToFilter) return;
    requestAnimationFrame(() => {
      const el = filterBarRef.current;
      if (!el) return;
      const offset = getFilterScrollOffset();
      const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - offset);
      window.scrollTo({ top, behavior: 'smooth' });
    });
  }, [location.state]);

  const shownResults = results.slice(0, visibleCount);
  const remaining = results.length - shownResults.length;

  useEffect(() => {
    if (remaining <= 0) return;
    const el = loadMoreRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((c) => Math.min(c + 12, results.length));
        }
      },
      { rootMargin: '220px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [remaining, results.length]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-5 py-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Search size={19} />
          </span>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Tra cứu danh mục sản phẩm
            </div>
            <h1 className="mt-0.5 text-lg sm:text-xl font-extrabold text-stone-900">
              {rawQuery ? (
                <>
                  Kết quả cho <span className="text-brand-600">“{rawQuery}”</span>
                </>
              ) : (
                'Tất cả sản phẩm tìm kiếm'
              )}
            </h1>
          </div>
        </div>

        <span className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1.5 text-xs font-bold text-stone-700">
          {results.length} kết quả phù hợp
        </span>
      </div>

      {/* Unified Responsive Filter & Sort Bar (Desktop & Mobile) */}
      <div ref={filterBarRef} className="scroll-mt-24">
        <ProductFilterBar
          catFilter={catFilter}
          brandFilters={brandFilters}
          priceFilter={priceFilter}
          otherFilters={otherFilters}
          sortBy={sortBy}
          resultCount={results.length}
          onChangeCat={(val) => updateFilterParam('danh_muc', val)}
          onToggleBrand={toggleBrandFilter}
          onChangePrice={(val) => updateFilterParam('gia', val)}
          onToggleOther={toggleOtherFilter}
          onChangeSort={(val) => updateFilterParam('sap_xep', val)}
          onClearAll={handleClearFilters}
        />
      </div>

      {results.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200/90 bg-white px-6 py-14 text-center shadow-xs">
          <span className="mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
            <PackageSearch size={24} />
          </span>
          <h2 className="text-base font-bold text-stone-900">
            {baseResults.length === 0
              ? 'Không tìm thấy sản phẩm khớp từ khóa'
              : 'Không có sản phẩm khớp bộ lọc'}
          </h2>
          <p className="mt-1 max-w-md text-sm text-stone-500">
            {baseResults.length === 0
              ? 'Hãy thử tìm kiếm với tên ngắn gọn hơn (ví dụ: Yến sào, Rong nho, Đông trùng, KhaNest).'
              : 'Có kết quả khớp từ khóa nhưng đã bị ẩn bởi bộ lọc hiện tại.'}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            {baseResults.length > 0 && hasActiveFilters && (
              <button
                type="button"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700"
                onClick={handleClearFilters}
              >
                <RotateCcw size={13} /> Hủy bộ lọc
              </button>
            )}
            <Link
              to="/?scroll=san-pham"
              className="inline-flex items-center rounded-xl bg-brand-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-brand-700"
            >
              Xem toàn bộ sản phẩm
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {shownResults.map(({ product, variant }) => (
              <ProductCard
                key={variant.ma_quy_cach}
                product={product}
                initialVariantId={variant.ma_quy_cach}
              />
            ))}
          </div>
          {remaining > 0 && (
            <div
              ref={loadMoreRef}
              className="py-3 text-center text-xs font-medium text-stone-500"
            >
              Đang tải thêm sản phẩm...
            </div>
          )}
        </>
      )}
    </div>
  );
};
