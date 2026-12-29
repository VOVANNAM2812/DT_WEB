import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatVND, getEffectiveVariantPrice, getVariantPrimaryImage, handleImageError } from '../utils/format';
import { searchProducts } from '../utils/searchProducts';
import '../../css/ProductSearch.css';

interface Props {
  mobile?: boolean;
  query: string;
  setQuery: (value: string) => void;
  onSearch: (event: React.FormEvent) => void;
}

export function ProductSearch({ mobile, query, setQuery, onSearch }: Props) {
  const { db } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const visible = open && !!query.trim();
  const results = useMemo(() => visible ? searchProducts(db, query) : [], [db, query, visible]);
  const suggestions = results.slice(0, 5).map(({ product, variant }) => ({
    product, variant,
    url: '/san-pham/' + product.ma_danh_muc + '/' + product.ma_san_pham + '?qc=' + variant.ma_quy_cach,
  }));

  function close() { setOpen(false); setActive(-1); }
  useEffect(close, [location.key]);
  useEffect(() => {
    if (!visible) return;
    const outside = (event: PointerEvent) => {
      if (!form.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [visible]);
  useEffect(() => {
    if (active >= 0) document.getElementById(id + '-' + active)?.scrollIntoView({ block: 'nearest' });
  }, [active, id]);

  return <form ref={form} role="search"
    className={'product-search relative items-center rounded-xl border pl-3 pr-1 py-1 bg-stone-50 focus-within:border-brand-600 focus-within:bg-white focus-within:ring-3 focus-within:ring-brand-100 ' +
      (mobile ? 'flex border-brand-600' : 'hidden md:flex flex-1 max-w-xl border-stone-200')}
    onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}
    onSubmit={e => { close(); onSearch(e); }}>
    <Search size={16} className="text-stone-400 shrink-0 mr-2" />
    <input ref={input} autoFocus={mobile} autoComplete="off" role="combobox" aria-autocomplete="list"
      aria-expanded={visible} aria-controls={visible ? id : undefined}
      aria-activedescendant={suggestions[active] ? id + '-' + active : undefined}
      aria-label="Tìm kiếm sản phẩm" value={query}
      placeholder={mobile ? 'Bạn muốn tìm sản phẩm gì?' : 'Tìm yến sào DTNest, KhaNest, rong nho Okinawa...'}
      className="min-w-0 flex-1 bg-transparent text-base md:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
      onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
      onChange={e => { setQuery(e.target.value); setOpen(true); setActive(-1); }}
      onKeyDown={e => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Escape') close();
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          setOpen(true);
          setActive(e.key === 'ArrowDown' ? Math.min(active + 1, suggestions.length - 1) : Math.max(-1, active - 1));
        }
        if (e.key === 'Enter' && suggestions[active]) {
          e.preventDefault();
          navigate(suggestions[active].url);
          close();
          input.current?.blur();
        }
      }} />
    {query && <button type="button" aria-label="Xóa từ khóa" className="p-1 text-stone-400 hover:text-stone-700"
      onClick={() => { setQuery(''); close(); input.current?.focus(); }}><X size={16} /></button>}
    <button type="submit" className="ml-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-brand-700 shrink-0">
      {mobile ? 'Tìm' : 'Tìm kiếm'}
    </button>
    {visible && <div className="suggest-panel">
      <div role="status" className="suggest-heading">{results.length ? 'Sản phẩm gợi ý' : 'Không tìm thấy sản phẩm phù hợp.'}</div>
      <div role="listbox" id={id} aria-label="Sản phẩm gợi ý" className="suggest-list">
        {suggestions.map(({ product, variant, url }, index) => {
          const { finalPrice, originalPrice } = getEffectiveVariantPrice(db, variant.ma_quy_cach, variant.gia_ban);
          return <Link key={variant.ma_quy_cach} to={url} id={id + '-' + index} role="option"
            aria-selected={index === active} tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={close}>
            <img src={getVariantPrimaryImage(db, variant.ma_quy_cach)} alt="" onError={handleImageError} />
            <span><strong>{product.ten_san_pham}</strong><small>{variant.ten_quy_cach} · {variant.sku}</small></span>
            <span className="suggest-price">{formatVND(finalPrice)}
              {finalPrice < originalPrice && <del>{formatVND(originalPrice)}</del>}
            </span>
          </Link>;
        })}
      </div>
      {!!results.length && <button type="submit" className="suggest-all" onMouseDown={e => e.preventDefault()}>
        Xem tất cả kết quả ({results.length}) <ArrowRight size={15} />
      </button>}
    </div>}
  </form>;
}
