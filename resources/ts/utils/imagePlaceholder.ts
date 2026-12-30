import { resolveAssetUrl, TRANSPARENT_IMAGE_DATA_URI } from './format';

const LOGO_ASSET_PATH = '/images/logo/logo-192.webp';
let initialized = false;

function shouldSkipImage(img: HTMLImageElement): boolean {
  if (img.dataset.noLogoPlaceholder === '1') return true;
  if (img.dataset.fallbackApplied === '1') return false;
  const rawSrc = (img.getAttribute('src') || img.currentSrc || '').trim().toLowerCase();
  if (!rawSrc) return false;
  if (rawSrc.includes('/images/logo/') || rawSrc.includes('logo.png')) return true;
  if (rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')) return true;
  return false;
}

function applyErrorFallback(img: HTMLImageElement): void {
  img.dataset.fallbackApplied = '1';
  img.dataset.imgState = 'error';
  if (img.getAttribute('src') !== TRANSPARENT_IMAGE_DATA_URI) {
    img.src = TRANSPARENT_IMAGE_DATA_URI;
  }
}

function syncImageState(img: HTMLImageElement, srcChanged = false): void {
  const rawSrc = (img.getAttribute('src') || '').trim();

  // Giữ trạng thái lỗi (hiển thị nền logo) khi ảnh đã chuyển sang pixel trong suốt do lỗi tải
  if (img.dataset.fallbackApplied === '1' && rawSrc === TRANSPARENT_IMAGE_DATA_URI) {
    img.dataset.imgState = 'error';
    return;
  }

  // Nếu React/DOM gán src mới khác pixel lỗi, xóa cờ fallback cũ để ảnh mới tải lại bình thường
  if (srcChanged && rawSrc !== TRANSPARENT_IMAGE_DATA_URI) {
    if (img.dataset.fallbackApplied === '1') {
      delete img.dataset.fallbackApplied;
    }
    const fullSrc = img.dataset.fullSrc?.trim();
    if (img.dataset.thumbFallbackApplied === '1' && rawSrc !== fullSrc) {
      delete img.dataset.thumbFallbackApplied;
    }
  }

  if (shouldSkipImage(img)) {
    img.dataset.imgState = 'loaded';
    return;
  }

  if (img.complete && img.naturalWidth > 0 && img.currentSrc !== TRANSPARENT_IMAGE_DATA_URI) {
    img.dataset.imgState = 'loaded';
  } else {
    img.dataset.imgState = 'loading';
  }
}

function scanTree(node: Node): void {
  if (node instanceof HTMLImageElement) {
    syncImageState(node);
    return;
  }
  if (node instanceof HTMLElement || node instanceof Document || node instanceof DocumentFragment) {
    const imgs = node.querySelectorAll('img');
    for (let i = 0; i < imgs.length; i++) {
      syncImageState(imgs[i]);
    }
  }
}

/**
 * Hiển thị logo DT FOOD làm nền chờ cho tất cả ảnh khi chưa tải xong,
 * giữ logo khi ảnh lỗi (không thay bằng ảnh sản phẩm khác) và tự động gỡ nền ngay khi ảnh thật load xong.
 */
export function initImageLogoPlaceholder(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  initialized = true;

  const logoUrl = resolveAssetUrl(LOGO_ASSET_PATH);
  if (logoUrl) {
    document.documentElement.style.setProperty('--dt-logo-placeholder', `url("${logoUrl}")`);
  }

  // Bắt sự kiện load/error ở pha capture cho mọi thẻ <img> trong toàn bộ ứng dụng
  document.addEventListener(
    'load',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      if (
        target.dataset.fallbackApplied === '1' &&
        (target.getAttribute('src') || '').trim() === TRANSPARENT_IMAGE_DATA_URI
      ) {
        target.dataset.imgState = 'error';
        return;
      }
      target.dataset.imgState = 'loaded';
    },
    true
  );

  document.addEventListener(
    'error',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      if (shouldSkipImage(target)) {
        target.dataset.imgState = 'loaded';
        return;
      }
      // Nếu ảnh thumbnail 420px chưa có (ví dụ ảnh admin mới tải lên), thử lại bằng ảnh gốc trước khi hiện logo
      const fullSrc = target.dataset.fullSrc?.trim();
      if (fullSrc && target.dataset.thumbFallbackApplied !== '1' && target.src !== fullSrc) {
        target.dataset.thumbFallbackApplied = '1';
        target.dataset.imgState = 'loading';
        target.src = fullSrc;
        return;
      }
      // Giữ logo hiển thị khi ảnh lỗi/timeout, không thay bằng ảnh sản phẩm khác
      applyErrorFallback(target);
    },
    true
  );

  scanTree(document);

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        mutation.addedNodes.forEach((added) => scanTree(added));
      } else if (
        mutation.type === 'attributes' &&
        mutation.target instanceof HTMLImageElement
      ) {
        syncImageState(mutation.target, true);
      }
    }
  });

  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'srcset'],
  });
}
