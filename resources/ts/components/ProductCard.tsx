import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Star } from 'lucide-react';
import { SanPham } from '../types';
import { useStore } from '../context/StoreContext';
import {
  formatVND,
  getDefaultVariant,
  getEffectiveVariantPrice,
  getProductPrimaryImage,
  getProductRating,
  getProductVariants,
  getVariantPrimaryImage,
  handleImageError,
  resolveProductThumbUrl,
} from '../utils/format';

interface ProductCardProps {
  product: SanPham;
  initialVariantId?: number;
  featured?: boolean;
  priority?: boolean;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  initialVariantId,
  featured = false,
  priority = false,
}) => {
  const { db, addToCart } = useStore();
  const variants = useMemo(
    () => getProductVariants(db, product.ma_san_pham, true),
    [db, product.ma_san_pham]
  );

  const activeVariant =
    (initialVariantId ? variants.find((v) => v.ma_quy_cach === initialVariantId) : undefined) ??
    variants[0] ??
    getDefaultVariant(db, product.ma_san_pham, false);

  const primaryImage = activeVariant
    ? getVariantPrimaryImage(db, activeVariant.ma_quy_cach)
    : getProductPrimaryImage(db, product.ma_san_pham);
  const thumbImage = resolveProductThumbUrl(primaryImage);

  const { originalPrice, finalPrice, discountPercent } = activeVariant
    ? getEffectiveVariantPrice(db, activeVariant.ma_quy_cach, activeVariant.gia_ban)
    : { originalPrice: 0, finalPrice: 0, discountPercent: 0 };

  const { avg, count } = getProductRating(db, product.ma_san_pham);
  const outOfStock = !activeVariant || activeVariant.so_luong_ton <= 0;
  const detailUrl = activeVariant
    ? `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}?qc=${activeVariant.ma_quy_cach}`
    : `/san-pham/${product.ma_danh_muc}/${product.ma_san_pham}`;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-600/45 hover:shadow-md">
      {/* Ảnh sản phẩm + các nhãn phụ đặt gọn ở 4 góc */}
      <Link
        to={detailUrl}
        aria-label={product.ten_san_pham}
        className="relative block aspect-square w-full overflow-hidden bg-stone-100"
      >
        <img
          key={thumbImage}
          src={thumbImage}
          data-full-src={primaryImage}
          alt={
            activeVariant
              ? `${product.ten_san_pham} - ${activeVariant.ten_quy_cach}`
              : product.ten_san_pham
          }
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'low'}
          decoding="async"
          onError={handleImageError}
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            outOfStock ? 'opacity-65' : ''
          }`}
        />

        {/* Nhãn trạng thái sản phẩm */}
        {(featured || discountPercent > 0 || outOfStock) && (
          <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
            {featured && (
              <span className="rounded bg-[#006837] px-1.5 py-1 text-[11px] sm:text-[13px] font-bold leading-tight text-white shadow-sm">
                Nổi bật
              </span>
            )}
            {discountPercent > 0 && (
              <span className="inline-flex items-center rounded-md bg-red-600 px-1.5 py-0.5 text-[11px] font-extrabold leading-tight text-white">
                -{discountPercent}%
              </span>
            )}
            {outOfStock && (
              <span className="inline-flex items-center rounded-md bg-stone-800 px-1.5 py-0.5 text-[11px] font-bold leading-tight text-white">
                Hết hàng
              </span>
            )}
          </div>
        )}

        {/* Góc trên phải: Nhãn Không đường */}
        {product.khong_duong === 1 && (
          <span className="absolute top-2 right-2 inline-flex items-center rounded-md bg-teal-700 px-1.5 py-0.5 text-[10px] sm:text-[11px] font-bold leading-tight text-white">
            Không đường
          </span>
        )}

        {/* Góc dưới trái: Quy cách đóng gói */}
        {activeVariant && (
          <span className="absolute bottom-2 left-2 max-w-[calc(100%-64px)] truncate rounded-md bg-stone-900/75 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-semibold leading-tight text-white backdrop-blur-[2px]">
            {activeVariant.ten_quy_cach}
          </span>
        )}

        {/* Góc dưới phải: Đánh giá sao */}
        {count > 0 && (
          <span className="absolute bottom-2 right-2 inline-flex items-center gap-0.5 rounded-md bg-white/95 px-1.5 py-0.5 text-[10.5px] sm:text-[11px] font-extrabold leading-tight text-stone-900 shadow-xs">
            <Star size={10.5} className="fill-amber-500 text-amber-500 shrink-0" />
            <span>{avg}</span>
          </span>
        )}
      </Link>

      {/* Thân thẻ tối giản: Tên -> Giá -> Nút mua */}
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <Link
          to={detailUrl}
          className="line-clamp-2 min-h-[2.45rem] text-[13.5px] sm:text-[14.5px] font-bold leading-snug text-stone-900 transition-colors group-hover:text-brand-600"
        >
          {product.ten_san_pham}
        </Link>

        <div className="mt-auto pt-2.5 flex flex-col gap-2.5">
          <div className="flex items-baseline gap-1.5 flex-wrap">
            <strong
              className={`text-[15.5px] sm:text-[17px] font-extrabold tracking-tight leading-none ${
                discountPercent > 0 ? 'text-red-600' : 'text-brand-600'
              }`}
            >
              {formatVND(finalPrice)}
            </strong>
            {discountPercent > 0 && (
              <del className="text-[11.5px] font-medium text-stone-400">
                {formatVND(originalPrice)}
              </del>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => activeVariant && addToCart(activeVariant.ma_quy_cach, 1)}
            className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
              outOfStock
                ? 'cursor-not-allowed bg-stone-200 text-stone-500'
                : 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800'
            }`}
          >
            <ShoppingCart size={14} />
            <span>{outOfStock ? 'Tạm hết hàng' : 'Thêm vào giỏ'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
