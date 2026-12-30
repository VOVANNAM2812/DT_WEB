import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Banner } from '../types';
import { resolveAssetUrl } from '../utils/format';

interface BannerCarouselProps {
  banners: Banner[];
  intervalMs?: number;
}

type SlidePhase = 'idle' | 'dragging' | 'animating-next' | 'animating-prev' | 'snapping-back';

const TAP_TOLERANCE_PX = 10;
const ANIMATION_MS = 420;

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  banners,
  intervalMs = 5000,
}) => {
  const navigate = useNavigate();
  const count = banners.length;

  const [activeIdx, setActiveIdx] = useState(0);
  const [phase, setPhase] = useState<SlidePhase>('idle');
  const [dragPx, setDragPx] = useState(0);
  const [pendingTargetIdx, setPendingTargetIdx] = useState<number | null>(null);
  const [isPaused, setIsPaused] = useState(false);
  const [isTabVisible, setIsTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible'
  );
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [mountedIndices, setMountedIndices] = useState<Set<number>>(() => new Set([0]));
  const [failedIds, setFailedIds] = useState<Set<number>>(() => new Set());

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastX: number;
    lockedAxis: null | 'x' | 'y';
  } | null>(null);
  const resumeTimerRef = useRef<number | null>(null);
  const animTimerRef = useRef<number | null>(null);

  const safeIdx = count > 0 ? activeIdx % count : 0;
  const defaultPrevIdx = count > 0 ? (safeIdx - 1 + count) % count : 0;
  const defaultNextIdx = count > 0 ? (safeIdx + 1) % count : 0;

  const prevSlotIdx =
    phase === 'animating-prev' && pendingTargetIdx !== null ? pendingTargetIdx : defaultPrevIdx;
  const nextSlotIdx =
    phase === 'animating-next' && pendingTargetIdx !== null ? pendingTargetIdx : defaultNextIdx;

  // Keep activeIdx valid if banner list changes
  useEffect(() => {
    setActiveIdx((prev) => (count > 0 ? prev % count : 0));
    setPhase('idle');
    setDragPx(0);
    setPendingTargetIdx(null);
    setMountedIndices(new Set([0]));
  }, [count]);

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, []);

  // Pause when browser tab is hidden
  useEffect(() => {
    const onVisibility = () => {
      setIsTabVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Preload first banner image in <head>
  useEffect(() => {
    if (count === 0) return;
    const first = banners[0];
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const href = resolveAssetUrl(
      isMobile && first.duong_dan_anh_mobile ? first.duong_dan_anh_mobile : first.duong_dan_anh
    );
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.href = href;
    document.head.appendChild(link);
    return () => {
      if (link.parentNode) {
        link.parentNode.removeChild(link);
      }
    };
  }, [banners, count]);

  const [firstSlideLoaded, setFirstSlideLoaded] = useState(false);

  // Chỉ tải ảnh banner đầu tiên khi mới mở trang (tránh 3 banner tải cùng lúc làm nghẽn mạng 3G).
  // Sau khi banner đầu tải xong (hoặc người dùng chuyển slide), mới tải dần banner kế tiếp.
  useEffect(() => {
    if (count === 0) return;
    setMountedIndices((prev) => {
      const next = new Set(prev);
      next.add(safeIdx);
      if (count > 1 && (firstSlideLoaded || safeIdx > 0 || phase !== 'idle')) {
        next.add(defaultNextIdx);
        if (phase === 'dragging' || phase === 'animating-prev' || safeIdx > 0) {
          next.add(defaultPrevIdx);
        }
      }
      return next.size === prev.size ? prev : next;
    });
  }, [safeIdx, defaultNextIdx, defaultPrevIdx, count, firstSlideLoaded, phase]);

  // Dự phòng: nếu ảnh đầu tiên tải lâu trên mạng chậm, cho phép mount slide kế sau 3.5s để auto-slide mượt.
  useEffect(() => {
    if (count <= 1 || firstSlideLoaded) return;
    const timer = window.setTimeout(() => setFirstSlideLoaded(true), 3500);
    return () => window.clearTimeout(timer);
  }, [count, firstSlideLoaded]);

  useEffect(() => {
    return () => {
      if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  const pauseTemporarily = useCallback((durationMs = 8000) => {
    setIsPaused(true);
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      setIsPaused(false);
    }, durationMs);
  }, []);

  const clearAnimTimer = () => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
  };

  const finishAnimation = useCallback(
    (targetIdx: number | null) => {
      clearAnimTimer();
      if (targetIdx !== null) {
        setActiveIdx(targetIdx);
      }
      setPendingTargetIdx(null);
      setDragPx(0);
      setPhase('idle');
    },
    []
  );

  const slideTo = useCallback(
    (targetIndex: number, dir: 'next' | 'prev') => {
      if (count <= 1) return;
      const normalized = ((targetIndex % count) + count) % count;
      if (normalized === safeIdx) {
        setPhase('snapping-back');
        setDragPx(0);
        clearAnimTimer();
        animTimerRef.current = window.setTimeout(() => finishAnimation(null), ANIMATION_MS);
        return;
      }

      setMountedIndices((prev) => {
        if (prev.has(normalized)) return prev;
        const next = new Set(prev);
        next.add(normalized);
        return next;
      });

      if (prefersReducedMotion) {
        setActiveIdx(normalized);
        setDragPx(0);
        setPhase('idle');
        return;
      }

      setPendingTargetIdx(normalized);
      setPhase(dir === 'next' ? 'animating-next' : 'animating-prev');
      clearAnimTimer();
      animTimerRef.current = window.setTimeout(() => {
        finishAnimation(normalized);
      }, ANIMATION_MS + 30);
    },
    [count, safeIdx, prefersReducedMotion, finishAnimation]
  );

  // Auto-advance every 5 seconds
  useEffect(() => {
    if (count <= 1 || isPaused || !isTabVisible || prefersReducedMotion || phase !== 'idle') {
      return;
    }
    const timer = window.setInterval(() => {
      slideTo(safeIdx + 1, 'next');
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [count, isPaused, isTabVisible, prefersReducedMotion, phase, intervalMs, safeIdx, slideTo]);

  const goToIndex = useCallback(
    (index: number, explicitDir?: 'next' | 'prev') => {
      if (count <= 1 || phase !== 'idle') return;
      const normalized = ((index % count) + count) % count;
      const dir = explicitDir ?? (normalized < safeIdx ? 'prev' : 'next');
      slideTo(normalized, dir);
      pauseTemporarily();
    },
    [count, phase, safeIdx, slideTo, pauseTemporarily]
  );

  const openBannerLink = useCallback(
    (banner: Banner | undefined) => {
      if (!banner?.duong_dan_lien_ket) return;
      const link = banner.duong_dan_lien_ket.trim();
      if (!link) return;
      if (/^https?:\/\//i.test(link)) {
        window.open(link, '_blank', 'noopener,noreferrer');
      } else {
        navigate(link, { state: { scrollToProducts: Date.now() } });
      }
    },
    [navigate]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // If an animation was finishing, settle it cleanly before starting a new drag
    if (phase === 'animating-next' || phase === 'animating-prev') {
      finishAnimation(pendingTargetIdx);
    } else if (phase === 'snapping-back') {
      finishAnimation(null);
    }

    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lockedAxis: null,
    };
    setIsPaused(true);

    if (e.pointerType === 'mouse' && e.currentTarget.setPointerCapture) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr || ptr.id !== e.pointerId || count <= 1) return;

    const dx = e.clientX - ptr.startX;
    const dy = e.clientY - ptr.startY;
    ptr.lastX = e.clientX;

    if (!ptr.lockedAxis) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        ptr.lockedAxis = 'x';
        setPhase('dragging');
      } else if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        ptr.lockedAxis = 'y';
        return;
      } else {
        return;
      }
    }

    if (ptr.lockedAxis === 'x') {
      const width = viewportRef.current?.clientWidth || 1;
      const clamped = Math.max(-width, Math.min(width, dx));
      setDragPx(clamped);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ptr = pointerRef.current;
    if (!ptr || ptr.id !== e.pointerId) return;
    pointerRef.current = null;

    if (e.pointerType === 'mouse' && e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    const dx = e.clientX - ptr.startX;
    const dy = e.clientY - ptr.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    // 1. Horizontal drag release
    if (ptr.lockedAxis === 'x' && count > 1) {
      const width = viewportRef.current?.clientWidth || 320;
      const threshold = Math.min(80, Math.max(36, width * 0.16));

      if (dx <= -threshold) {
        slideTo(safeIdx + 1, 'next');
        pauseTemporarily();
      } else if (dx >= threshold) {
        slideTo(safeIdx - 1, 'prev');
        pauseTemporarily();
      } else {
        // Smoothly snap back to active slide
        setPhase('snapping-back');
        setDragPx(0);
        clearAnimTimer();
        animTimerRef.current = window.setTimeout(() => finishAnimation(null), 340);
        pauseTemporarily(5000);
      }
      return;
    }

    // 2. Tap / Click (Left 25% -> prev, Right 25% -> next, Center 50% -> link)
    if (absX <= TAP_TOLERANCE_PX && absY <= TAP_TOLERANCE_PX) {
      const rect = e.currentTarget.getBoundingClientRect();
      const ratio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;

      if (count > 1 && ratio < 0.25) {
        goToIndex(safeIdx - 1, 'prev');
      } else if (count > 1 && ratio > 0.75) {
        goToIndex(safeIdx + 1, 'next');
      } else {
        openBannerLink(banners[safeIdx]);
      }
      return;
    }

    setDragPx(0);
    setPhase('idle');
    pauseTemporarily(5000);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current?.id !== e.pointerId) return;
    pointerRef.current = null;
    if (phase === 'dragging') {
      setPhase('snapping-back');
      setDragPx(0);
      clearAnimTimer();
      animTimerRef.current = window.setTimeout(() => finishAnimation(null), 340);
    }
    pauseTemporarily(5000);
  };

  const handleTrackTransitionEnd = (e: React.TransitionEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget || e.propertyName !== 'transform') return;
    if (phase === 'animating-next' || phase === 'animating-prev') {
      finishAnimation(pendingTargetIdx);
    } else if (phase === 'snapping-back') {
      finishAnimation(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' && count > 1) {
      e.preventDefault();
      goToIndex(safeIdx + 1, 'next');
    } else if (e.key === 'ArrowLeft' && count > 1) {
      e.preventDefault();
      goToIndex(safeIdx - 1, 'prev');
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openBannerLink(banners[safeIdx]);
    }
  };

  const renderBannerSlot = (idx: number, slotClass: string, isCurrent: boolean) => {
    const banner = banners[idx];
    if (!banner) return null;
    const shouldRenderImage = mountedIndices.has(idx) && !failedIds.has(banner.ma_banner);
    const desktopSrc = resolveAssetUrl(banner.duong_dan_anh);
    const mobileSrc = banner.duong_dan_anh_mobile
      ? resolveAssetUrl(banner.duong_dan_anh_mobile)
      : null;

    const imgStyle = {
      '--banner-pos-desktop': banner.vi_tri_anh || 'center',
      '--banner-pos-mobile': banner.vi_tri_anh_mobile || banner.vi_tri_anh || 'center',
    } as React.CSSProperties;

    return (
      <div className={`dt-banner-slot ${slotClass}`} aria-hidden={!isCurrent}>
        {shouldRenderImage && (
          <picture className="dt-banner-picture">
            {mobileSrc && <source media="(max-width: 767px)" srcSet={mobileSrc} />}
            <img
              src={desktopSrc}
              alt={banner.tieu_de ?? ''}
              className="dt-banner-img"
              style={imgStyle}
              loading={idx === 0 ? 'eager' : 'lazy'}
              decoding="async"
              fetchPriority={idx === 0 ? 'high' : 'low'}
              draggable={false}
              onLoad={() => {
                if (idx === 0 && !firstSlideLoaded) setFirstSlideLoaded(true);
              }}
              onError={() => {
                if (idx === 0 && !firstSlideLoaded) setFirstSlideLoaded(true);
                setFailedIds((prev) => {
                  if (prev.has(banner.ma_banner)) return prev;
                  const next = new Set(prev);
                  next.add(banner.ma_banner);
                  return next;
                });
              }}
            />
          </picture>
        )}
      </div>
    );
  };

  if (count === 0) {
    return (
      <section className="dt-banner-wrap" aria-label="Banner khuyến mãi">
        <div className="dt-banner-viewport" />
      </section>
    );
  }

  let trackTransform = 'translate3d(0, 0, 0)';
  if (phase === 'dragging') {
    trackTransform = `translate3d(${dragPx}px, 0, 0)`;
  } else if (phase === 'animating-next') {
    trackTransform = 'translate3d(-100%, 0, 0)';
  } else if (phase === 'animating-prev') {
    trackTransform = 'translate3d(100%, 0, 0)';
  }

  const isAnimating =
    phase === 'animating-next' || phase === 'animating-prev' || phase === 'snapping-back';

  return (
    <section
      className="dt-banner-wrap"
      aria-roledescription="carousel"
      aria-label="Banner nổi bật"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => {
        if (!pointerRef.current) setIsPaused(false);
      }}
      onFocus={() => setIsPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsPaused(false);
        }
      }}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={viewportRef}
        className={`dt-banner-viewport ${phase === 'dragging' ? 'is-dragging' : ''}`}
        tabIndex={0}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        <div
          className={`dt-banner-track ${isAnimating ? 'is-animating' : ''}`}
          style={{ transform: trackTransform }}
          onTransitionEnd={handleTrackTransitionEnd}
        >
          {count > 1 && renderBannerSlot(prevSlotIdx, 'dt-banner-slot-prev', false)}
          {renderBannerSlot(safeIdx, 'dt-banner-slot-active', true)}
          {count > 1 && renderBannerSlot(nextSlotIdx, 'dt-banner-slot-next', false)}
        </div>
      </div>

      {count > 1 && (
        <div className="dt-banner-dots" role="tablist" aria-label="Chọn banner">
          {banners.map((banner, idx) => {
            const visualIdx =
              (phase === 'animating-next' || phase === 'animating-prev') &&
              pendingTargetIdx !== null
                ? pendingTargetIdx
                : safeIdx;
            const isActive = idx === visualIdx;
            return (
              <button
                key={banner.ma_banner}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={banner.tieu_de || `Banner ${idx + 1}`}
                className={`dt-banner-dot ${isActive ? 'is-active' : ''}`}
                onClick={() => goToIndex(idx)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};
