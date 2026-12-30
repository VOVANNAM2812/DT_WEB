import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import { handleImageError } from '../utils/format';

export interface LightboxImageItem {
  src: string;
  alt?: string;
}

export interface ImageLightboxProps {
  open: boolean;
  images: LightboxImageItem[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  title?: string;
  onClose: () => void;
}

export const ImageLightbox: React.FC<ImageLightboxProps> = ({
  open,
  images,
  initialIndex = 0,
  onIndexChange,
  title,
  onClose,
}) => {
  const count = images.length;
  const clampIndex = useCallback(
    (idx: number) => (count > 0 ? ((idx % count) + count) % count : 0),
    [count]
  );

  const [activeIdx, setActiveIdx] = useState(() => clampIndex(initialIndex));
  const [isZoomed, setIsZoomed] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const didSwipeRef = useRef(false);
  const thumbRefs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (!open) return;
    setActiveIdx(clampIndex(initialIndex));
    setIsZoomed(false);
  }, [open, initialIndex, clampIndex]);

  const goTo = useCallback(
    (nextIdx: number) => {
      if (count <= 0) return;
      const normalized = clampIndex(nextIdx);
      setActiveIdx(normalized);
      setIsZoomed(false);
      onIndexChange?.(normalized);
    },
    [count, clampIndex, onIndexChange]
  );

  const goPrev = useCallback(() => {
    if (count <= 1) return;
    goTo(activeIdx - 1);
  }, [count, activeIdx, goTo]);

  const goNext = useCallback(() => {
    if (count <= 1) return;
    goTo(activeIdx + 1);
  }, [count, activeIdx, goTo]);

  useEffect(() => {
    if (!open) return;
    const activeThumb = thumbRefs.current[activeIdx];
    activeThumb?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [open, activeIdx]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowLeft' && count > 1) {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight' && count > 1) {
        e.preventDefault();
        goNext();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, count, goPrev, goNext, onClose]);

  if (!open || count === 0) return null;

  const safeIdx = clampIndex(activeIdx);
  const current = images[safeIdx];
  const caption = title || current?.alt || 'Xem ảnh phóng to';

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (isZoomed || count <= 1 || e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || isZoomed || count <= 1 || e.changedTouches.length === 0) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      didSwipeRef.current = true;
      window.setTimeout(() => {
        didSwipeRef.current = false;
      }, 300);
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  return createPortal(
    <div
      className="dt-lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={caption}
      onClick={onClose}
    >
      <div className="dt-lightbox-topbar" onClick={(e) => e.stopPropagation()}>
        <div className="dt-lightbox-meta">
          {count > 1 && (
            <span className="dt-lightbox-counter">
              {safeIdx + 1} / {count}
            </span>
          )}
          <span className="dt-lightbox-title">{caption}</span>
        </div>

        <div className="dt-lightbox-actions">
          <button
            type="button"
            className="dt-lightbox-icon-btn"
            onClick={() => setIsZoomed((z) => !z)}
            aria-label={isZoomed ? 'Thu nhỏ ảnh vừa màn hình' : 'Phóng to ảnh thêm'}
            title={isZoomed ? 'Thu nhỏ' : 'Phóng to'}
          >
            {isZoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          </button>
          <button
            type="button"
            className="dt-lightbox-icon-btn"
            onClick={onClose}
            aria-label="Đóng xem ảnh"
            title="Đóng (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div
        className={`dt-lightbox-stage ${isZoomed ? 'is-zoomed' : ''}`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {count > 1 && !isZoomed && (
          <button
            type="button"
            className="dt-lightbox-nav prev"
            onClick={(e) => {
              e.stopPropagation();
              goPrev();
            }}
            aria-label="Ảnh trước"
          >
            <ChevronLeft size={24} />
          </button>
        )}

        <div
          className="dt-lightbox-img-wrap"
          onClick={(e) => {
            e.stopPropagation();
            if (didSwipeRef.current) return;
            setIsZoomed((z) => !z);
          }}
        >
          <img
            key={current.src}
            src={current.src}
            alt={current.alt || caption}
            className="dt-lightbox-img"
            onError={handleImageError}
            draggable={false}
          />
        </div>

        {count > 1 && !isZoomed && (
          <button
            type="button"
            className="dt-lightbox-nav next"
            onClick={(e) => {
              e.stopPropagation();
              goNext();
            }}
            aria-label="Ảnh sau"
          >
            <ChevronRight size={24} />
          </button>
        )}
      </div>

      {count > 1 && (
        <div
          className="dt-lightbox-thumbs"
          onClick={(e) => e.stopPropagation()}
          role="list"
          aria-label="Chọn nhanh ảnh"
        >
          {images.map((img, idx) => (
            <button
              key={`${img.src.slice(0, 32)}-${idx}`}
              ref={(el) => {
                thumbRefs.current[idx] = el;
              }}
              type="button"
              className={`dt-lightbox-thumb ${idx === safeIdx ? 'active' : ''}`}
              onClick={() => goTo(idx)}
              aria-label={`Xem ảnh ${idx + 1}`}
              aria-current={idx === safeIdx ? 'true' : undefined}
            >
              <img src={img.src} alt={img.alt || `Ảnh ${idx + 1}`} onError={handleImageError} />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
};
