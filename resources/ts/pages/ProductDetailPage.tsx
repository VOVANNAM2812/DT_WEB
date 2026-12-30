import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Pencil,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  Truck,
  X,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCard } from '../components/ProductCard';
const ImageLightbox = React.lazy(async () => ({
  default: (await import('../components/ImageLightbox')).ImageLightbox,
}));
const ConfirmDialog = React.lazy(async () => ({
  default: (await import('../components/ConfirmDialog')).ConfirmDialog,
}));
import {
  DEFAULT_PRODUCT_IMAGE,
  formatDateTime,
  formatVND,
  getDefaultVariant,
  getEffectiveVariantPrice,
  getProductRating,
  getProductVariants,
  getVariantImages,
  handleImageError,
  productBelongsToCategory,
  resolveAssetUrl,
  resolveProductThumbUrl,
} from '../utils/format';

const RatingStars: React.FC<{ value: number; size?: number }> = ({ value, size = 15 }) => (
  <span className="pd-stars" aria-hidden="true">
    {[1, 2, 3, 4, 5].map((n) => {
      const fillPct = Math.max(0, Math.min(1, value - (n - 1))) * 100;
      return (
        <span key={n} className="pd-star-slot" style={{ width: size, height: size }}>
          <Star size={size} color="#d1d5db" fill="#e5e7eb" />
          {fillPct > 0 && (
            <span className="pd-star-fill" style={{ width: `${fillPct}%` }}>
              <Star size={size} color="#f59e0b" fill="#f59e0b" />
            </span>
          )}
        </span>
      );
    })}
  </span>
);

export const ProductDetailPage: React.FC = () => {
  const { productId } = useParams<{ productId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { db, addToCart, settings, currentCustomer, submitReview, deleteReview } = useStore();
  const navigate = useNavigate();

  const sp = db.san_pham.find(
    (p) => p.hien_thi === 1 && (p.ma_san_pham === Number(productId) || p.slug === productId)
  );
  const variants = useMemo(
    () => (sp ? getProductVariants(db, sp.ma_san_pham, true) : []),
    [db, sp]
  );
  const qcParam = searchParams.get('qc');

  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(() => {
    const parsed = qcParam ? Number(qcParam) : NaN;
    if (!Number.isNaN(parsed) && variants.some((v) => v.ma_quy_cach === parsed)) {
      return parsed;
    }
    return variants[0]?.ma_quy_cach ?? null;
  });

  useEffect(() => {
    const parsed = qcParam ? Number(qcParam) : NaN;
    if (!Number.isNaN(parsed) && variants.some((v) => v.ma_quy_cach === parsed)) {
      setSelectedVariantId(parsed);
    } else if (variants.length > 0) {
      setSelectedVariantId((prev) =>
        prev && variants.some((v) => v.ma_quy_cach === prev) ? prev : variants[0].ma_quy_cach
      );
    } else {
      setSelectedVariantId(null);
    }
  }, [sp?.ma_san_pham, qcParam, variants]);

  const activeVariant =
    variants.find((v) => v.ma_quy_cach === selectedVariantId) ??
    variants[0] ??
    (sp ? getDefaultVariant(db, sp.ma_san_pham, false) : null);

  const images = useMemo(
    () => (activeVariant ? getVariantImages(db, activeVariant.ma_quy_cach) : []),
    [db, activeVariant]
  );
  const [selectedImg, setSelectedImg] = useState(0);
  const [qty, setQty] = useState(1);
  const [reviewStars, setReviewStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [editingReviewId, setEditingReviewId] = useState<number | null>(null);
  const [editStars, setEditStars] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [editError, setEditError] = useState('');
  const [deletingReviewId, setDeletingReviewId] = useState<number | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isDraggingThumbs, setIsDraggingThumbs] = useState(false);
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [loadedFullUrl, setLoadedFullUrl] = useState('');
  const thumbStripRef = useRef<HTMLDivElement | null>(null);
  const thumbBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const ctaRowRef = useRef<HTMLDivElement | null>(null);
  const photoTouchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipePhotoRef = useRef(false);
  const momentumRafRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    lastX: number;
    lastTime: number;
    velocity: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
  });

  useEffect(() => {
    setSelectedImg(0);
    setQty(1);
    setLightboxOpen(false);
  }, [productId, activeVariant?.ma_quy_cach]);

  useEffect(() => {
    setEditingReviewId(null);
    setDeletingReviewId(null);
    setEditError('');
  }, [productId]);

  const handleSelectVariant = (maQuyCach: number) => {
    setSelectedVariantId(maQuyCach);
    const next = new URLSearchParams(searchParams);
    next.set('qc', String(maQuyCach));
    setSearchParams(next, { replace: true });
  };

  const updateThumbScrollState = () => {
    const el = thumbStripRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    setCanScrollLeft(el.scrollLeft > 2);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
  };

  useEffect(() => {
    const activeBtn = thumbBtnRefs.current[selectedImg];
    if (activeBtn && thumbStripRef.current) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [selectedImg]);

  useEffect(() => {
    const el = thumbStripRef.current;
    if (!el) return;
    updateThumbScrollState();
    const onResize = () => updateThumbScrollState();
    window.addEventListener('resize', onResize);
    const raf = requestAnimationFrame(updateThumbScrollState);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(raf);
    };
  }, [images.length, productId]);

  useEffect(() => {
    const el = ctaRowRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        // Chỉ hiện thanh ghim đáy trên mobile khi người dùng đã cuộn qua khu vực nút mua chính
        const passedBelow = !entry.isIntersecting && entry.boundingClientRect.top < 0;
        setShowMobileStickyBar(passedBelow);
      },
      { threshold: 0 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [productId]);

  const handlePhotoTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (images.length <= 1 || e.touches.length !== 1) return;
    const t = e.touches[0];
    photoTouchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handlePhotoTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = photoTouchStartRef.current;
    photoTouchStartRef.current = null;
    if (!start || images.length <= 1 || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 38 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      didSwipePhotoRef.current = true;
      window.setTimeout(() => {
        didSwipePhotoRef.current = false;
      }, 350);
      if (dx < 0) handleNextImage();
      else handlePrevImage();
    }
  };

  const handleOpenLightbox = () => {
    if (didSwipePhotoRef.current) return;
    setLightboxOpen(true);
  };

  const handleScrollThumbs = (direction: -1 | 1) => {
    const el = thumbStripRef.current;
    if (!el) return;
    const firstItem = el.querySelector<HTMLElement>('.pd-thumb-item');
    const step = firstItem ? Math.round(firstItem.getBoundingClientRect().width + 8) : 86;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handlePrevImage = () => {
    if (images.length <= 1) return;
    setSelectedImg((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    if (images.length <= 1) return;
    setSelectedImg((prev) => (prev + 1) % images.length);
  };

  const stopMomentum = () => {
    if (momentumRafRef.current !== null) {
      cancelAnimationFrame(momentumRafRef.current);
      momentumRafRef.current = null;
    }
  };

  useEffect(() => stopMomentum, []);

  const handleThumbMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = thumbStripRef.current;
    if (!el || e.button !== 0) return;
    stopMomentum();
    const now = performance.now();
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      lastTime: now,
      velocity: 0,
      moved: false,
    };
    setIsDraggingThumbs(true);

    const onWindowMouseMove = (ev: MouseEvent) => {
      const state = dragStateRef.current;
      const strip = thumbStripRef.current;
      if (!state.active || !strip) return;
      const dx = ev.clientX - state.startX;
      if (Math.abs(dx) > 3) {
        state.moved = true;
      }
      if (state.moved) {
        ev.preventDefault();
        strip.scrollLeft = state.startScrollLeft - dx;
        const t = performance.now();
        const dt = Math.max(1, t - state.lastTime);
        const instantVel = (state.lastX - ev.clientX) / dt;
        state.velocity = state.velocity * 0.4 + instantVel * 0.6;
        state.lastX = ev.clientX;
        state.lastTime = t;
      }
    };

    const onWindowMouseUp = () => {
      window.removeEventListener('mousemove', onWindowMouseMove);
      window.removeEventListener('mouseup', onWindowMouseUp);
      const state = dragStateRef.current;
      state.active = false;
      setIsDraggingThumbs(false);

      let vel = state.velocity * 16;
      if (state.moved && Math.abs(vel) > 0.6) {
        const step = () => {
          const strip = thumbStripRef.current;
          if (!strip || Math.abs(vel) < 0.35) {
            momentumRafRef.current = null;
            return;
          }
          strip.scrollLeft += vel;
          vel *= 0.92;
          momentumRafRef.current = requestAnimationFrame(step);
        };
        momentumRafRef.current = requestAnimationFrame(step);
      }

      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    };

    window.addEventListener('mousemove', onWindowMouseMove);
    window.addEventListener('mouseup', onWindowMouseUp);
  };

  if (!sp || !activeVariant) {
    return (
      <div className="card" style={{ padding: 36, textAlign: 'center' }}>
        <h2>Không tìm thấy sản phẩm</h2>
        <Link to="/?scroll=san-pham" className="btn btn-primary">
          Quay lại danh sách sản phẩm
        </Link>
      </div>
    );
  }

  const category = db.danh_muc.find((c) => c.ma_danh_muc === sp.ma_danh_muc);
  const { originalPrice, finalPrice, discountPercent, promotion } = getEffectiveVariantPrice(
    db,
    activeVariant.ma_quy_cach,
    activeVariant.gia_ban
  );
  const savedAmount = Math.max(0, originalPrice - finalPrice);
  const { avg: ratingAvg, count: ratingCount } = getProductRating(db, sp.ma_san_pham);
  const reviews = db.danh_gia_san_pham.filter((r) => r.ma_san_pham === sp.ma_san_pham);
  const activeUrl =
    images[selectedImg]?.duong_dan_anh ||
    resolveAssetUrl(DEFAULT_PRODUCT_IMAGE);
  const activeThumbUrl = resolveProductThumbUrl(activeUrl);
  const hasSeparateThumb = activeThumbUrl !== activeUrl;
  const isFullPhotoLoaded = !hasSeparateThumb || loadedFullUrl === activeUrl;
  const displayTitle = `${sp.ten_san_pham} — ${activeVariant.ten_quy_cach}`;
  const lightboxImages =
    images.length > 0
      ? images.map((img, idx) => ({
          src: img.duong_dan_anh,
          alt: `${displayTitle} (${idx + 1}/${images.length})`,
        }))
      : [{ src: activeUrl, alt: displayTitle }];
  const related = db.san_pham
    .filter(
      (p) =>
        p.hien_thi === 1 &&
        p.ma_san_pham !== sp.ma_san_pham &&
        productBelongsToCategory(db, p, sp.ma_danh_muc) &&
        getProductVariants(db, p.ma_san_pham, true).length > 0
    )
    .slice(0, 5);

  const starCounts = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: reviews.filter((r) => r.so_sao === star).length,
  }));

  const scrollToReviews = () => {
    const el = document.getElementById('pd-reviews-section');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const specRows: { label: string; value: string }[] = [
    { label: 'Mã quy cách (SKU)', value: activeVariant.sku },
    { label: 'Quy cách đang chọn', value: activeVariant.ten_quy_cach },
    ...(variants.length > 1
      ? [{ label: 'Tất cả quy cách', value: variants.map((v) => v.ten_quy_cach).join(' • ') }]
      : []),
    ...(sp.thuong_hieu ? [{ label: 'Thương hiệu', value: sp.thuong_hieu }] : []),
    ...(category ? [{ label: 'Danh mục', value: category.ten_danh_muc }] : []),
    { label: 'Phân loại', value: sp.khong_duong === 1 ? 'Không đường (phù hợp ăn kiêng)' : 'Tiêu chuẩn' },
    {
      label: 'Tình trạng kho',
      value:
        activeVariant.so_luong_ton > 0
          ? `Còn hàng (${activeVariant.so_luong_ton} sản phẩm)`
          : 'Tạm hết hàng',
    },
    { label: 'Xuất xứ', value: settings.address },
  ];

  return (
    <div className="pd-page flex flex-col gap-5">
      {/* Breadcrumb */}
      <nav className="pd-breadcrumb" aria-label="Đường dẫn">
        <Link to="/">Trang chủ</Link>
        <span aria-hidden="true">/</span>
        <Link to="/?scroll=san-pham">Sản phẩm</Link>
        {category && (
          <>
            <span aria-hidden="true">/</span>
            <Link to={`/?danh_muc=${category.ma_danh_muc}`}>{category.ten_danh_muc}</Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="pd-breadcrumb-current font-semibold">{sp.ten_san_pham}</span>
      </nav>

      {/* 1. KHỐI MUA HÀNG CHÍNH (HERO) */}
      <section className="card pd-hero-card rounded-2xl border border-stone-200/90 bg-white shadow-xs">
        {/* Cột trái: Thư viện ảnh sản phẩm */}
        <div className="pd-gallery">
          <div
            className="pd-main-photo"
            onTouchStart={handlePhotoTouchStart}
            onTouchEnd={handlePhotoTouchEnd}
          >
            <button
              type="button"
              className="pd-photo-trigger"
              onClick={handleOpenLightbox}
              aria-label={`Phóng to ảnh ${sp.ten_san_pham}`}
              style={{ position: 'relative' }}
            >
              {hasSeparateThumb && (
                <img
                  key={`thumb-${activeThumbUrl}`}
                  src={activeThumbUrl}
                  data-full-src={activeUrl}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  onError={handleImageError}
                  draggable={false}
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              )}
              <img
                key={activeUrl}
                src={activeUrl}
                alt={sp.ten_san_pham}
                fetchPriority="high"
                decoding="async"
                data-no-logo-placeholder={hasSeparateThumb ? '1' : undefined}
                onLoad={() => setLoadedFullUrl(activeUrl)}
                onError={handleImageError}
                draggable={false}
                style={{
                  position: 'relative',
                  width: '100%',
                  height: '100%',
                  objectFit: 'cover',
                  opacity: isFullPhotoLoaded ? 1 : 0,
                  transition: 'opacity 180ms ease-out',
                }}
              />
            </button>
            <span className="pd-zoom-badge" aria-hidden="true">
              <ZoomIn size={15} />
            </span>

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  className="pd-nav-btn prev"
                  onClick={(e) => {
                    e.stopPropagation();
                    handlePrevImage();
                  }}
                  aria-label="Ảnh trước"
                >
                  <ChevronLeft size={20} />
                </button>
                <button
                  type="button"
                  className="pd-nav-btn next"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleNextImage();
                  }}
                  aria-label="Ảnh sau"
                >
                  <ChevronRight size={20} />
                </button>
                <span className="pd-photo-counter" aria-live="polite">
                  {selectedImg + 1}/{images.length}
                </span>
              </>
            )}
          </div>

          {images.length > 1 && (
            <div className="pd-thumb-wrap">
              {canScrollLeft && (
                <button
                  type="button"
                  className="pd-thumb-scroll-btn prev"
                  onClick={() => handleScrollThumbs(-1)}
                  aria-label="Kéo thanh ảnh sang trái"
                >
                  <ChevronLeft size={16} />
                </button>
              )}

              <div
                ref={thumbStripRef}
                className={`pd-thumb-strip ${isDraggingThumbs ? 'is-dragging' : ''}`}
                onScroll={updateThumbScrollState}
                onMouseDown={handleThumbMouseDown}
                role="list"
                aria-label="Danh sách ảnh sản phẩm"
              >
                {images.map((img, idx) => (
                  <button
                    key={img.ma_anh}
                    ref={(el) => {
                      thumbBtnRefs.current[idx] = el;
                    }}
                    type="button"
                    className={`pd-thumb-item ${idx === selectedImg ? 'active' : ''}`}
                    onMouseEnter={() => {
                      if (!dragStateRef.current.active) setSelectedImg(idx);
                    }}
                    onClick={() => {
                      if (!dragStateRef.current.moved) setSelectedImg(idx);
                    }}
                    aria-label={`Xem ảnh ${idx + 1}`}
                    aria-current={idx === selectedImg ? 'true' : undefined}
                  >
                    <img
                      src={resolveProductThumbUrl(img.duong_dan_anh)}
                      data-full-src={img.duong_dan_anh}
                      alt={`${sp.ten_san_pham} #${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      onError={handleImageError}
                      draggable={false}
                    />
                  </button>
                ))}
              </div>

              {canScrollRight && (
                <button
                  type="button"
                  className="pd-thumb-scroll-btn next"
                  onClick={() => handleScrollThumbs(1)}
                  aria-label="Kéo thanh ảnh sang phải"
                >
                  <ChevronRight size={16} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Cột phải: Thông tin & Mua hàng theo chuẩn sàn TMĐT */}
        <div className="pd-info-col">
          {/* Nhãn phân loại */}
          <div className="pd-top-tags">
            <span className="pd-mall-tag">Chính hãng</span>
            {sp.thuong_hieu && (
              <span className="pd-brand-line">
                Thương hiệu: <strong>{sp.thuong_hieu}</strong>
              </span>
            )}
            {sp.khong_duong === 1 && (
              <span className="pd-tag-outline">Không đường</span>
            )}
          </div>

          {/* Tên sản phẩm */}
          <h1 className="pd-title">{sp.ten_san_pham}</h1>

          {/* Thanh chỉ số đánh giá & tình trạng */}
          <div className="pd-metrics-bar">
            <button
              type="button"
              className="pd-metric-btn"
              onClick={scrollToReviews}
            >
              {ratingCount > 0 ? (
                <>
                  <span className="pd-metric-score">{ratingAvg.toFixed(1)}</span>
                  <RatingStars value={ratingAvg} size={15} />
                  <span className="pd-metric-divider" aria-hidden="true">|</span>
                  <span className="pd-metric-count">
                    <strong>{ratingCount}</strong> Đánh giá
                  </span>
                </>
              ) : (
                <>
                  <RatingStars value={0} size={15} />
                  <span className="pd-metric-divider" aria-hidden="true">|</span>
                  <span className="pd-metric-count">Chưa có đánh giá</span>
                </>
              )}
            </button>

            <span className="pd-metric-divider" aria-hidden="true">|</span>

            <span className={`pd-stock-status ${activeVariant.so_luong_ton > 0 ? 'is-available' : 'is-out'}`}>
              {activeVariant.so_luong_ton > 0 ? 'Còn hàng' : 'Tạm hết hàng'}
            </span>
            <span className="pd-metric-divider" aria-hidden="true">|</span>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              SKU: <strong>{activeVariant.sku}</strong>
            </span>
          </div>

          {/* Khung giá phẳng sắc nét (không gradient) */}
          <div className="pd-price-panel">
            <div className="pd-price-row">
              <strong className={`pd-price-current ${discountPercent > 0 ? 'is-sale' : ''}`}>
                {formatVND(finalPrice)}
              </strong>
              {discountPercent > 0 && (
                <>
                  <del className="pd-price-old">{formatVND(originalPrice)}</del>
                  <span className="pd-sale-badge">-{discountPercent}%</span>
                </>
              )}
            </div>
            {savedAmount > 0 && (
              <div className="pd-saving-note">
                Tiết kiệm {formatVND(savedAmount)} so với giá niêm yết
              </div>
            )}
          </div>

          {/* Các dòng thuộc tính căn cột thẳng hàng kiểu Shopee / Tiki */}
          <div className="pd-attr-list">
            {promotion && (
              <div className="pd-attr-row">
                <span className="pd-attr-label">Khuyến mãi</span>
                <div className="pd-attr-val">
                  <span className="pd-promo-chip">
                    <Tag size={13} /> {promotion.ten_khuyen_mai}
                  </span>
                  <span className="pd-attr-sub">
                    Áp dụng đến {formatDateTime(promotion.ngay_ket_thuc)}
                  </span>
                </div>
              </div>
            )}

            <div className="pd-attr-row">
              <span className="pd-attr-label">Quy cách</span>
              <div className="pd-attr-val pd-variant-options" role="radiogroup" aria-label="Chọn quy cách đóng gói">
                {variants.map((v) => {
                  const isActive = v.ma_quy_cach === activeVariant.ma_quy_cach;
                  const isOut = v.so_luong_ton <= 0;
                  return (
                    <button
                      key={v.ma_quy_cach}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      onClick={() => handleSelectVariant(v.ma_quy_cach)}
                      className={`pd-variant-pill pd-variant-btn ${isActive ? 'is-active' : ''} ${isOut ? 'is-out' : ''}`}
                    >
                      {isActive && <Check size={13} strokeWidth={2.8} />}
                      <span>{v.ten_quy_cach}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pd-attr-row">
              <span className="pd-attr-label">Vận chuyển</span>
              <div className="pd-attr-val pd-shipping-info">
                <div className="pd-shipping-line">
                  <Truck size={16} className="pd-attr-icon" />
                  <span>
                    <strong>Miễn phí vận chuyển</strong> cho đơn từ {formatVND(settings.freeShippingThreshold)}
                  </span>
                </div>
                <div className="pd-shipping-line pd-attr-sub">
                  <MapPin size={14} />
                  <span>Gửi từ: {settings.address}</span>
                </div>
              </div>
            </div>

            <div className="pd-attr-row pd-attr-qty-row">
              <span className="pd-attr-label">Số lượng</span>
              <div className="pd-attr-val pd-qty-controls">
                <div className="pd-qty-stepper">
                  <button
                    type="button"
                    className="pd-qty-btn"
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    disabled={qty <= 1}
                    aria-label="Giảm số lượng"
                  >
                    −
                  </button>
                  <span className="pd-qty-value">{qty}</span>
                  <button
                    type="button"
                    className="pd-qty-btn"
                    onClick={() => setQty((q) => Math.min(Math.max(1, activeVariant.so_luong_ton), q + 1))}
                    disabled={qty >= activeVariant.so_luong_ton}
                    aria-label="Tăng số lượng"
                  >
                    +
                  </button>
                </div>
                <span className="pd-stock-hint">
                  {activeVariant.so_luong_ton > 0 ? `${activeVariant.so_luong_ton} sản phẩm có sẵn` : 'Hết hàng'}
                </span>
              </div>
            </div>
          </div>

          {/* Cụm nút hành động (phẳng, rõ nét, không gradient) */}
          <div ref={ctaRowRef} className="pd-cta-row">
            <button
              type="button"
              className="pd-cta-btn pd-cta-cart"
              disabled={activeVariant.so_luong_ton <= 0}
              onClick={() => addToCart(activeVariant.ma_quy_cach, qty)}
            >
              <ShoppingCart size={18} />
              <span>Thêm vào giỏ hàng</span>
            </button>

            <button
              type="button"
              className="pd-cta-btn pd-cta-buy"
              disabled={activeVariant.so_luong_ton <= 0}
              onClick={() => {
                addToCart(activeVariant.ma_quy_cach, qty);
                navigate('/thanh-toan');
              }}
            >
              <span>Mua ngay</span>
            </button>
          </div>

          {/* Cam kết mua sắm dưới chân cột mua hàng (chỉ icon + thông tin, không bo khung) */}
          <div className="pd-service-strip">
            <h3 className="pd-service-heading">An Tâm Mua Sắm tại DT FOOD</h3>
            <div className="pd-service-list">
              <div className="pd-service-item">
                <svg
                  className="pd-service-icon"
                  viewBox="0 0 32 32"
                  width="32"
                  height="32"
                  aria-hidden="true"
                >
                  <path
                    d="M16 3.5L6 7.5V15.2C6 21.6 10.2 26.9 16 28.8C21.8 26.9 26 21.6 26 15.2V7.5L16 3.5Z"
                    fill="#dff5e8"
                    stroke="#249360"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M11.8 16.2L14.7 19.1L20.5 13.3"
                    fill="none"
                    stroke="#249360"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="pd-service-text">
                  <strong>100% Chính hãng</strong>
                  <span>Sản phẩm DT FOOD</span>
                </div>
              </div>

              <div className="pd-service-item">
                <svg
                  className="pd-service-icon"
                  viewBox="0 0 32 32"
                  width="32"
                  height="32"
                  aria-hidden="true"
                >
                  <path
                    d="M12.2 20.5L9.2 28.2L13.2 26.4L15.4 28.8L16 22"
                    fill="#bfead3"
                    stroke="#249360"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M19.8 20.5L22.8 28.2L18.8 26.4L16.6 28.8L16 22"
                    fill="#bfead3"
                    stroke="#249360"
                    strokeWidth="1.7"
                    strokeLinejoin="round"
                  />
                  <circle
                    cx="16"
                    cy="13"
                    r="8.8"
                    fill="#fdecc8"
                    stroke="#c88a2e"
                    strokeWidth="1.8"
                  />
                  <path
                    d="M16 8.4L17.23 11.3L20.37 11.58L18 13.65L18.7 16.72L16 15.1L13.3 16.72L14 13.65L11.63 11.58L14.77 11.3Z"
                    fill="#f8d38a"
                    stroke="#c88a2e"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="pd-service-text">
                  <strong>Chuẩn ISO &amp; HACCP</strong>
                  <span>Sản xuất đạt chuẩn quốc tế</span>
                </div>
              </div>

              <div className="pd-service-item">
                <svg
                  className="pd-service-icon"
                  viewBox="0 0 32 32"
                  width="32"
                  height="32"
                  aria-hidden="true"
                >
                  <path d="M16 4L26.5 9.6L16 15.2L5.5 9.6Z" fill="#fef5df" />
                  <path d="M5.5 9.6L16 15.2V27.5L5.5 21.8Z" fill="#fde8b9" />
                  <path d="M26.5 9.6L16 15.2V27.5L26.5 21.8Z" fill="#f9d994" />
                  <path
                    d="M16 4L26.5 9.6V21.8L16 27.5L5.5 21.8V9.6Z"
                    fill="none"
                    stroke="#c88a2e"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M5.5 9.6L16 15.2L26.5 9.6M16 15.2V27.5"
                    fill="none"
                    stroke="#c88a2e"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M10.8 6.8L21.2 12.4V16.8"
                    fill="none"
                    stroke="#c88a2e"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <div className="pd-service-text">
                  <strong>Được kiểm hàng</strong>
                  <span>Kiểm khi nhận hàng</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. CHI TIẾT & MÔ TẢ SẢN PHẨM (chứa bảng SKU, Thương hiệu, Quy cách, Mô tả & Thành phần) */}
      <section className="card pd-section-card rounded-2xl border border-stone-200/90 bg-white shadow-xs">
        <h2 className="pd-block-heading">Thông tin chi tiết</h2>
        <div className="pd-detail-table" role="table" aria-label="Bảng thông số sản phẩm">
          {specRows.map((row) => (
            <div key={row.label} className="pd-detail-tr" role="row">
              <div className="pd-detail-th" role="rowheader">{row.label}</div>
              <div className="pd-detail-td" role="cell">{row.value}</div>
            </div>
          ))}
        </div>

        <h2 className="pd-block-heading">Mô tả sản phẩm</h2>
        <div className="pd-prose-box">
          <p className="pd-description">
            {sp.mo_ta || 'Đang cập nhật mô tả chi tiết cho sản phẩm này.'}
          </p>

          <div className="pd-ingredient-callout">
            <strong>Thành phần nguyên liệu:</strong>
            <p>{sp.thanh_phan || 'Đang cập nhật thông tin thành phần.'}</p>
          </div>
        </div>
      </section>

      {/* 3. HƯỚNG DẪN SỬ DỤNG & BẢO QUẢN (tách riêng) */}
      <section className="card pd-section-card rounded-2xl border border-stone-200/90 bg-white shadow-xs">
        <h2 className="pd-block-heading">Hướng dẫn sử dụng &amp; Bảo quản</h2>
        <div className="pd-guide-grid">
          <div className="pd-guide-box">
            <h3>Cách sử dụng</h3>
            <p>{sp.cach_dung || 'Lắc nhẹ trước khi dùng, ngon hơn khi ướp lạnh.'}</p>
          </div>

          <div className="pd-guide-box">
            <h3>Bảo quản &amp; Lưu ý</h3>
            <ul className="pd-guide-list">
              <li>Bảo quản nơi khô ráo, thoáng mát, tránh ánh nắng trực tiếp.</li>
              <li>Nên dùng hết ngay sau khi mở nắp hoặc giữ lạnh và dùng trong 24 giờ.</li>
              <li>Không sử dụng sản phẩm khi nắp hũ bị phồng hoặc quá hạn in trên bao bì.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 4. ĐÁNH GIÁ SẢN PHẨM */}
      <section id="pd-reviews-section" className="card pd-section-card rounded-2xl border border-stone-200/90 bg-white shadow-xs scroll-mt-24">
        <h2 className="pd-block-heading">Đánh giá sản phẩm</h2>

        <div className="pd-rating-overview">
          <div className="pd-rating-overview-score">
            <div className="pd-rating-big">
              <strong>{ratingCount > 0 ? ratingAvg.toFixed(1) : '0.0'}</strong>
              <span>trên 5</span>
            </div>
            <RatingStars value={ratingAvg} size={20} />
            <span className="pd-rating-sub">{ratingCount} đánh giá</span>
          </div>

          <div className="pd-rating-bars">
            {starCounts.map(({ star, count }) => {
              const pct = ratingCount > 0 ? Math.round((count / ratingCount) * 100) : 0;
              return (
                <div key={star} className="pd-rating-bar-row">
                  <span className="pd-rating-bar-label">
                    {star} <Star size={12} fill="#f59e0b" color="#f59e0b" />
                  </span>
                  <div className="pd-rating-bar-track">
                    <div className="pd-rating-bar-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="pd-rating-bar-count">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {currentCustomer ? (
          reviews.some((r) => r.ma_khach_hang === currentCustomer.ma_khach_hang) ? (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-200/80 bg-brand-50/60 px-4 py-3 text-xs sm:text-sm text-brand-900">
              <span>
                Bạn đã gửi đánh giá cho sản phẩm này. Bạn có thể <strong>chỉnh sửa</strong> hoặc{' '}
                <strong>xóa</strong> bình luận của mình ngay bên dưới.
              </span>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setReviewError('');
                const res = await submitReview(sp.ma_san_pham, reviewStars, reviewComment);
                if (!res.ok) {
                  setReviewError(res.error ?? 'Không thể gửi đánh giá');
                  return;
                }
                setReviewComment('');
              }}
              className="pd-review-form"
            >
              <div className="pd-review-stars-row">
                <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>Đánh giá của bạn:</span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewStars(n)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        cursor: 'pointer',
                        padding: 3,
                      }}
                      aria-label={`${n} sao`}
                    >
                      <Star
                        size={22}
                        fill={n <= reviewStars ? '#f59e0b' : 'none'}
                        color={n <= reviewStars ? '#f59e0b' : '#d1d5db'}
                      />
                    </button>
                  ))}
                </div>
              </div>
              {reviewError && (
                <div style={{ color: '#b91c1c', fontSize: '0.86rem' }}>{reviewError}</div>
              )}
              <div className="pd-review-input-row">
                <input
                  className="form-input"
                  placeholder="Chia sẻ trải nghiệm thực tế của bạn về sản phẩm..."
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                />
                <button type="submit" className="btn btn-primary pd-review-submit">
                  Gửi đánh giá
                </button>
              </div>
            </form>
          )
        ) : (
          <div className="pd-review-login-prompt">
            Vui lòng{' '}
            <Link to="/dang-nhap" style={{ color: 'var(--brand-primary)', fontWeight: 700 }}>
              đăng nhập bằng SĐT / OTP
            </Link>{' '}
            để gửi nhận xét cho sản phẩm này.
          </div>
        )}

        {reviews.length === 0 ? (
          <p className="pd-review-empty">
            Chưa có nhận xét nào cho sản phẩm này.
          </p>
        ) : (
          <div className="pd-review-list">
            {reviews.map((rv) => {
              const customer = db.khach_hang.find((k) => k.ma_khach_hang === rv.ma_khach_hang);
              const displayName = customer?.ho_ten || `Khách hàng #${rv.ma_khach_hang}`;
              const initial = displayName.trim().charAt(0).toUpperCase();
              const isOwner = Boolean(
                currentCustomer && rv.ma_khach_hang === currentCustomer.ma_khach_hang
              );
              const isEditing = editingReviewId === rv.ma_danh_gia;

              return (
                <div key={rv.ma_danh_gia} className="pd-review-item">
                  <div className="pd-review-avatar" aria-hidden="true">
                    {initial}
                  </div>
                  <div className="pd-review-body">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <strong className="pd-review-author">{displayName}</strong>
                        {isOwner && (
                          <span className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200/80">
                            Của bạn
                          </span>
                        )}
                      </div>

                      {isOwner && !isEditing && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReviewId(rv.ma_danh_gia);
                              setEditStars(rv.so_sao);
                              setEditComment(rv.binh_luan);
                              setEditError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-bold text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700"
                          >
                            <Pencil size={12} />
                            <span>Sửa</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingReviewId(rv.ma_danh_gia)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1 text-xs font-bold text-red-600 transition-colors hover:bg-red-100"
                          >
                            <Trash2 size={12} />
                            <span>Xóa</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {isEditing ? (
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          setEditError('');
                          const res = await submitReview(sp.ma_san_pham, editStars, editComment);
                          if (!res.ok) {
                            setEditError(res.error ?? 'Không thể cập nhật đánh giá');
                            return;
                          }
                          setEditingReviewId(null);
                        }}
                        className="mt-2 space-y-2.5 rounded-xl border border-stone-200 bg-stone-50/70 p-3"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-stone-700">Số sao:</span>
                          <div className="inline-flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setEditStars(n)}
                                className="p-0.5"
                                aria-label={`${n} sao`}
                              >
                                <Star
                                  size={19}
                                  fill={n <= editStars ? '#f59e0b' : 'none'}
                                  color={n <= editStars ? '#f59e0b' : '#cbd5e1'}
                                />
                              </button>
                            ))}
                          </div>
                        </div>

                        {editError && (
                          <div className="text-xs font-semibold text-red-600">{editError}</div>
                        )}

                        <textarea
                          rows={3}
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                          value={editComment}
                          onChange={(e) => setEditComment(e.target.value)}
                          placeholder="Nhập nội dung đánh giá của bạn..."
                        />

                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingReviewId(null);
                              setEditError('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
                          >
                            <X size={13} /> Hủy
                          </button>
                          <button
                            type="submit"
                            className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-brand-700"
                          >
                            <Check size={13} /> Lưu thay đổi
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <RatingStars value={rv.so_sao} size={13} />
                        <span className="pd-review-date">{formatDateTime(rv.ngay_tao)}</span>
                        <p className="pd-review-text">{rv.binh_luan}</p>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {deletingReviewId !== null && (
          <React.Suspense fallback={null}>
            <ConfirmDialog
              open
              title="Xóa đánh giá này?"
              description="Nhận xét và số sao bạn đã gửi cho sản phẩm này sẽ bị xóa vĩnh viễn. Bạn vẫn có thể viết đánh giá mới sau đó."
              confirmLabel="Xóa đánh giá"
              variant="danger"
              onConfirm={() => {
                if (deletingReviewId !== null) {
                  deleteReview(deletingReviewId);
                  if (editingReviewId === deletingReviewId) {
                    setEditingReviewId(null);
                  }
                }
                setDeletingReviewId(null);
              }}
              onCancel={() => setDeletingReviewId(null)}
            />
          </React.Suspense>
        )}
      </section>

      {/* 5. SẢN PHẨM CÙNG DANH MỤC */}
      {related.length > 0 && (
        <section className="pd-related-section">
          <div className="pd-related-head">
            <h2 className="pd-related-title">Sản phẩm cùng danh mục</h2>
            {category && (
              <Link to={`/?danh_muc=${category.ma_danh_muc}`} className="pd-related-more">
                Xem tất cả →
              </Link>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
            {related.map((p) => (
              <ProductCard key={p.ma_san_pham} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Thanh mua hàng ghim đáy cho Mobile khi cuộn qua khối Hero */}
      <div
        className={`pd-mobile-sticky-bar ${showMobileStickyBar ? 'is-visible' : ''}`}
        aria-hidden={!showMobileStickyBar}
      >
        <div className="pd-mobile-sticky-info">
          <button
            type="button"
            className="pd-mobile-sticky-thumb-btn"
            onClick={() => setLightboxOpen(true)}
            aria-label={`Phóng to ảnh ${sp.ten_san_pham}`}
          >
            <img
              src={activeThumbUrl}
              data-full-src={activeUrl}
              alt=""
              loading="lazy"
              decoding="async"
              onError={handleImageError}
              className="pd-mobile-sticky-thumb"
            />
          </button>
          <div className="pd-mobile-sticky-price">
            <strong>{formatVND(finalPrice * qty)}</strong>
            <span>{activeVariant.ten_quy_cach} · SL: {qty}</span>
          </div>
        </div>

        <div className="pd-mobile-sticky-actions">
          <button
            type="button"
            className="pd-mobile-cart-btn"
            disabled={activeVariant.so_luong_ton <= 0}
            onClick={() => addToCart(activeVariant.ma_quy_cach, qty)}
            aria-label="Thêm vào giỏ hàng"
          >
            <ShoppingCart size={18} />
          </button>
          <button
            type="button"
            className="pd-mobile-buy-btn"
            disabled={activeVariant.so_luong_ton <= 0}
            onClick={() => {
              addToCart(activeVariant.ma_quy_cach, qty);
              navigate('/thanh-toan');
            }}
          >
            Mua ngay
          </button>
        </div>
      </div>

      {lightboxOpen && (
        <React.Suspense fallback={null}>
          <ImageLightbox
            open
            images={lightboxImages}
            initialIndex={selectedImg}
            onIndexChange={setSelectedImg}
            title={displayTitle}
            onClose={() => setLightboxOpen(false)}
          />
        </React.Suspense>
      )}
    </div>
  );
};
