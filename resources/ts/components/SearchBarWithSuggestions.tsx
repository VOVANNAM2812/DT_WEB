import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Flame, PackageSearch, Search, Sparkles, X } from 'lucide-react';
import { DatabaseSchema } from '../types';
import { formatVND, handleImageError, resolveProductThumbUrl } from '../utils/format';
import {
  getDefaultSuggestedVariants,
  getHighlightSegments,
  searchCatalogVariants,
  SearchSuggestionItem,
} from '../utils/search';

const MAX_SUGGESTIONS = 8;
const DEFAULT_SUGGESTIONS_LIMIT = 6;
const POPULAR_KEYWORDS = [
  'Yến sào',
  'Rong nho',
  'Đông trùng',
  'Không đường',
  'Trẻ em',
  'KhaNest',
  'DTNest',
];

interface SearchBarWithSuggestionsProps {
  db: DatabaseSchema;
  query: string;
  onQueryChange: (nextQuery: string) => void;
  onSubmitSearch: (trimmedQuery: string) => void;
  onAfterNavigate?: () => void;
  placeholder?: string;
  submitLabel?: string;
  autoFocus?: boolean;
  variant?: 'desktop' | 'mobile';
}

const HighlightedText: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const segments = useMemo(() => getHighlightSegments(text, query), [text, query]);
  return (
    <>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark
            key={idx}
            className="rounded-xs bg-brand-100 px-0.5 font-extrabold text-brand-800"
          >
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </>
  );
};

export const SearchBarWithSuggestions: React.FC<SearchBarWithSuggestionsProps> = ({
  db,
  query,
  onQueryChange,
  onSubmitSearch,
  onAfterNavigate,
  placeholder = 'Tìm yến sào DTNest, KhaNest, rong nho Okinawa...',
  submitLabel = 'Tìm kiếm',
  autoFocus = false,
  variant = 'desktop',
}) => {
  const navigate = useNavigate();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery.length > 0;

  const allMatches = useMemo(() => {
    if (!isSearching) return [];
    return searchCatalogVariants(db, trimmedQuery);
  }, [db, isSearching, trimmedQuery]);

  const defaultSuggestions = useMemo(
    () => getDefaultSuggestedVariants(db, DEFAULT_SUGGESTIONS_LIMIT),
    [db]
  );

  const suggestions = useMemo(
    () => (isSearching ? allMatches.slice(0, MAX_SUGGESTIONS) : defaultSuggestions),
    [isSearching, allMatches, defaultSuggestions]
  );

  const showPopup = isOpen;

  // Đặt lại vị trí chọn khi từ khóa thay đổi
  useEffect(() => {
    setActiveIndex(-1);
  }, [trimmedQuery]);

  // Cuộn mục đang chọn bằng bàn phím vào vùng nhìn thấy
  useEffect(() => {
    if (!showPopup || activeIndex < 0) return;
    document
      .getElementById(`${listboxId}-opt-${activeIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, showPopup, listboxId]);

  // Đóng popup khi người dùng nhấn ra ngoài khu vực thanh tìm kiếm + popup
  useEffect(() => {
    if (!showPopup) return;

    const handleOutsidePointer = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (containerRef.current && target && !containerRef.current.contains(target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };

    document.addEventListener('mousedown', handleOutsidePointer);
    document.addEventListener('touchstart', handleOutsidePointer, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutsidePointer);
      document.removeEventListener('touchstart', handleOutsidePointer);
    };
  }, [showPopup]);

  const handleSelectSuggestion = (item: SearchSuggestionItem) => {
    setIsOpen(false);
    setActiveIndex(-1);
    onAfterNavigate?.();
    navigate(item.detailUrl);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showPopup && activeIndex >= 0 && activeIndex < suggestions.length) {
      handleSelectSuggestion(suggestions[activeIndex]);
      return;
    }
    setIsOpen(false);
    setActiveIndex(-1);
    onSubmitSearch(trimmedQuery);
  };

  const handleClear = () => {
    onQueryChange('');
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handlePickPopularKeyword = (keyword: string) => {
    onQueryChange(keyword);
    setIsOpen(true);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      if (showPopup) {
        e.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (!showPopup || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    }
  };

  const isDesktop = variant === 'desktop';

  return (
    <div
      ref={containerRef}
      className={isDesktop ? 'relative hidden md:block flex-1 max-w-xl' : 'relative w-full'}
    >
      <form
        onSubmit={handleFormSubmit}
        role="search"
        className={
          isDesktop
            ? `flex w-full items-center rounded-xl border pl-3.5 pr-1 py-1 transition-all ${
                showPopup
                  ? 'border-brand-600 bg-white ring-3 ring-brand-100'
                  : 'border-stone-200 bg-stone-50/90 focus-within:border-brand-600 focus-within:bg-white focus-within:ring-3 focus-within:ring-brand-100'
              }`
            : 'flex w-full items-center rounded-xl border border-brand-600 bg-white pl-3 pr-1 py-1 ring-2 ring-brand-100'
        }
      >
        <Search
          size={16}
          className={`shrink-0 mr-2 transition-colors ${
            showPopup ? 'text-brand-600' : 'text-stone-400'
          }`}
        />
        <input
          ref={inputRef}
          type="text"
          autoFocus={autoFocus}
          autoComplete="off"
          value={query}
          onFocus={() => setIsOpen(true)}
          onClick={() => {
            if (!isOpen) setIsOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            onQueryChange(next);
            // Đóng popup khi người dùng xóa trống nội dung tìm kiếm
            setIsOpen(next.trim().length > 0);
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label="Tìm kiếm sản phẩm"
          aria-autocomplete="list"
          aria-expanded={showPopup}
          aria-controls={showPopup ? listboxId : undefined}
          aria-activedescendant={
            showPopup && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
          }
          className="w-full bg-transparent text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Xóa từ khóa"
            className="inline-flex h-6 w-6 items-center justify-center rounded-full text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
          >
            <X size={14} />
          </button>
        )}
        <button
          type="submit"
          className={
            isDesktop
              ? 'ml-1 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-700 transition-colors shrink-0'
              : 'ml-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700 transition-colors shrink-0'
          }
        >
          {submitLabel}
        </button>
      </form>

      {/* Popup danh sách sản phẩm gợi ý */}
      {showPopup && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Gợi ý sản phẩm"
          className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl shadow-brand-900/12 ring-1 ring-black/4"
        >
          {/* Từ khóa tìm kiếm nhanh khi ô nhập đang trống */}
          {!isSearching && (
            <div className="border-b border-stone-100 bg-gradient-to-r from-brand-50/70 via-white to-gold-50/50 px-3.5 py-2.5">
              <div className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                <Flame size={12.5} className="text-gold-600" />
                <span>Từ khóa phổ biến</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_KEYWORDS.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => handlePickPopularKeyword(kw)}
                    className="rounded-full border border-stone-200/90 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 shadow-2xs transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          )}

          {suggestions.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-8 text-center">
              <span className="mb-2.5 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-stone-100 text-stone-400">
                <PackageSearch size={22} />
              </span>
              <p className="m-0 text-sm font-bold text-stone-800">
                Không tìm thấy sản phẩm cho “{trimmedQuery}”
              </p>
              <p className="mt-1 mb-3 text-xs text-stone-500">
                Thử chọn nhanh một từ khóa phổ biến bên dưới:
              </p>
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {POPULAR_KEYWORDS.slice(0, 5).map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => handlePickPopularKeyword(kw)}
                    className="rounded-full border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-semibold text-stone-700 transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/80 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles size={12.5} className="text-brand-600" />
                  <span>{isSearching ? 'Sản phẩm gợi ý' : 'Gợi ý nổi bật cho bạn'}</span>
                </span>
                {isSearching ? (
                  <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold normal-case text-brand-700">
                    {allMatches.length} kết quả
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold normal-case text-stone-400">
                    Chọn để xem chi tiết
                  </span>
                )}
              </div>

              <ul className="m-0 max-h-[390px] list-none divide-y divide-stone-100/90 overflow-y-auto p-1.5">
                {suggestions.map((item, index) => {
                  const isActive = index === activeIndex;
                  const outOfStock = item.variant.so_luong_ton <= 0;
                  return (
                    <li
                      key={item.variant.ma_quy_cach}
                      id={`${listboxId}-opt-${index}`}
                      role="option"
                      aria-selected={isActive}
                    >
                      <Link
                        to={item.detailUrl}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => {
                          setIsOpen(false);
                          setActiveIndex(-1);
                          onAfterNavigate?.();
                        }}
                        className={`group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-all ${
                          isActive
                            ? 'bg-brand-50/90 ring-1 ring-brand-200/80'
                            : 'hover:bg-stone-50'
                        }`}
                      >
                        {/* Hình ảnh sản phẩm */}
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-stone-200/80 bg-stone-100 shadow-2xs">
                          <img
                            src={resolveProductThumbUrl(item.image)}
                            data-full-src={item.image}
                            alt={`${item.product.ten_san_pham} - ${item.variant.ten_quy_cach}`}
                            loading="lazy"
                            decoding="async"
                            onError={handleImageError}
                            className={`h-full w-full object-cover transition-transform duration-200 group-hover:scale-105 ${
                              outOfStock ? 'opacity-60' : ''
                            }`}
                          />
                          {item.discountPercent > 0 && (
                            <span className="absolute top-0.5 left-0.5 rounded bg-red-600 px-1 py-px text-[9.5px] font-extrabold leading-tight text-white shadow-2xs">
                              -{item.discountPercent}%
                            </span>
                          )}
                        </div>

                        {/* Tên sản phẩm + quy cách + giá bán */}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-bold text-stone-900 group-hover:text-brand-700 transition-colors">
                            {isSearching ? (
                              <HighlightedText
                                text={item.product.ten_san_pham}
                                query={trimmedQuery}
                              />
                            ) : (
                              item.product.ten_san_pham
                            )}
                          </div>

                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                            {item.product.thuong_hieu && (
                              <span className="shrink-0 rounded bg-stone-100 px-1.5 py-px text-[10.5px] font-bold text-stone-600">
                                {item.product.thuong_hieu}
                              </span>
                            )}
                            <span className="truncate">
                              {isSearching ? (
                                <HighlightedText
                                  text={item.variant.ten_quy_cach}
                                  query={trimmedQuery}
                                />
                              ) : (
                                item.variant.ten_quy_cach
                              )}
                            </span>
                            {outOfStock && (
                              <span className="shrink-0 rounded bg-stone-200 px-1.5 py-px text-[10px] font-bold text-stone-600">
                                Hết hàng
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                            <strong
                              className={`text-[14px] font-extrabold leading-none ${
                                item.discountPercent > 0 ? 'text-red-600' : 'text-brand-600'
                              }`}
                            >
                              {formatVND(item.finalPrice)}
                            </strong>
                            {item.discountPercent > 0 && (
                              <del className="text-[11px] font-medium text-stone-400">
                                {formatVND(item.originalPrice)}
                              </del>
                            )}
                          </div>
                        </div>

                        <span
                          className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
                            isActive
                              ? 'bg-brand-600 text-white'
                              : 'bg-stone-100/80 text-stone-400 group-hover:bg-brand-100 group-hover:text-brand-700'
                          }`}
                        >
                          <ArrowRight size={14} />
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Footer */}
              <div className="border-t border-stone-100 bg-stone-50/80 p-2">
                {isSearching ? (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      setActiveIndex(-1);
                      onSubmitSearch(trimmedQuery);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-bold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50"
                  >
                    <span>
                      Xem tất cả {allMatches.length} kết quả cho “{trimmedQuery}”
                    </span>
                    <ArrowRight size={13} />
                  </button>
                ) : (
                  <Link
                    to="/?scroll=san-pham"
                    onClick={() => {
                      setIsOpen(false);
                      setActiveIndex(-1);
                      onAfterNavigate?.();
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-white border border-stone-200/80 px-3 py-2 text-xs font-bold text-brand-700 transition-colors hover:border-brand-300 hover:bg-brand-50"
                  >
                    <span>Xem toàn bộ danh mục sản phẩm</span>
                    <ArrowRight size={13} />
                  </Link>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
