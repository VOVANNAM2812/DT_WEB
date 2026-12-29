import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, PackageSearch, Search, X } from 'lucide-react';
import { DatabaseSchema } from '../types';
import { formatVND, handleImageError } from '../utils/format';
import {
  getHighlightSegments,
  searchCatalogVariants,
  SearchSuggestionItem,
} from '../utils/search';

const MAX_SUGGESTIONS = 8;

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

  const allMatches = useMemo(() => {
    if (!trimmedQuery) return [];
    return searchCatalogVariants(db, trimmedQuery);
  }, [db, trimmedQuery]);

  const suggestions = useMemo(
    () => allMatches.slice(0, MAX_SUGGESTIONS),
    [allMatches]
  );

  const showPopup = isOpen && trimmedQuery.length > 0;

  // Đóng popup ngay khi nội dung tìm kiếm bị xóa trống và đặt lại vị trí đang chọn
  useEffect(() => {
    setActiveIndex(-1);
    if (!trimmedQuery) {
      setIsOpen(false);
    }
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
            ? 'flex w-full items-center rounded-xl border border-stone-200 bg-stone-50/90 pl-3.5 pr-1 py-1 transition-all focus-within:border-brand-600 focus-within:bg-white focus-within:ring-3 focus-within:ring-brand-100'
            : 'flex w-full items-center rounded-xl border border-brand-600 bg-stone-50 pl-3 pr-1 py-1 focus-within:bg-white focus-within:ring-2 focus-within:ring-brand-100'
        }
      >
        <Search size={16} className="text-stone-400 shrink-0 mr-2" />
        <input
          ref={inputRef}
          type="text"
          autoFocus={autoFocus}
          autoComplete="off"
          value={query}
          onFocus={() => {
            if (query.trim().length > 0) setIsOpen(true);
          }}
          onChange={(e) => {
            const next = e.target.value;
            onQueryChange(next);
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
            className="p-1 text-stone-400 hover:text-stone-700 transition-colors"
          >
            <X size={15} />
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
          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-stone-200/95 bg-white shadow-xl shadow-stone-900/10"
        >
          {suggestions.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-7 text-center">
              <span className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-400">
                <PackageSearch size={20} />
              </span>
              <p className="m-0 text-sm font-bold text-stone-800">
                Không tìm thấy sản phẩm cho “{trimmedQuery}”
              </p>
              <p className="mt-1 mb-0 text-xs text-stone-500">
                Thử từ khóa khác như Yến sào, Rong nho, Đông trùng, KhaNest hoặc DTNest.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50/70 px-3.5 py-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <span>Sản phẩm gợi ý</span>
                <span className="text-brand-700">{allMatches.length} kết quả</span>
              </div>

              <ul className="m-0 max-h-[380px] list-none divide-y divide-stone-100 overflow-y-auto p-1.5">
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
                        className={`flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors ${
                          isActive ? 'bg-brand-50/90' : 'hover:bg-stone-50'
                        }`}
                      >
                        {/* Hình ảnh sản phẩm */}
                        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-stone-200/80 bg-stone-100">
                          <img
                            src={item.image}
                            alt={`${item.product.ten_san_pham} - ${item.variant.ten_quy_cach}`}
                            loading="lazy"
                            onError={handleImageError}
                            className={`h-full w-full object-cover ${outOfStock ? 'opacity-60' : ''}`}
                          />
                          {item.discountPercent > 0 && (
                            <span className="absolute top-0.5 left-0.5 rounded bg-red-600 px-1 py-px text-[9px] font-extrabold leading-tight text-white">
                              -{item.discountPercent}%
                            </span>
                          )}
                        </div>

                        {/* Tên sản phẩm + quy cách + giá bán */}
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px] font-bold text-stone-900">
                            <HighlightedText
                              text={item.product.ten_san_pham}
                              query={trimmedQuery}
                            />
                          </div>

                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                            <span className="truncate">
                              <HighlightedText
                                text={item.variant.ten_quy_cach}
                                query={trimmedQuery}
                              />
                            </span>
                            {outOfStock && (
                              <span className="shrink-0 rounded bg-stone-200 px-1.5 py-px text-[10px] font-bold text-stone-600">
                                Hết hàng
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                            <strong
                              className={`text-[13.5px] font-extrabold leading-none ${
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

                        <ArrowRight
                          size={15}
                          className={`shrink-0 transition-transform ${
                            isActive ? 'translate-x-0.5 text-brand-600' : 'text-stone-300'
                          }`}
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Footer dẫn sang trang kết quả đầy đủ */}
              <div className="border-t border-stone-100 bg-stone-50/70 p-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setActiveIndex(-1);
                    onSubmitSearch(trimmedQuery);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-brand-700 transition-colors hover:bg-brand-50"
                >
                  <span>
                    Xem tất cả {allMatches.length} kết quả cho “{trimmedQuery}”
                  </span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
