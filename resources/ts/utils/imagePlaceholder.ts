import { resolveAssetUrl } from './format';

const LOGO_ASSET_PATH = '/images/logo/logo-192.webp';
let initialized = false;

function shouldSkipImage(img: HTMLImageElement): boolean {
  if (img.dataset.noLogoPlaceholder === '1') return true;
  const rawSrc = (img.getAttribute('src') || img.currentSrc || '').trim().toLowerCase();
  if (!rawSrc) return false;
  if (rawSrc.includes('/images/logo/') || rawSrc.includes('logo.png')) return true;
  if (rawSrc.startsWith('data:') || rawSrc.startsWith('blob:')) return true;
  return false;
}

function syncImageState(img: HTMLImageElement): void {
  if (shouldSkipImage(img)) {
    img.dataset.imgState = 'loaded';
    return;
  }

  if (img.complete && img.naturalWidth > 0) {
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
 * và tự động gỡ nền ngay khi ảnh load hoàn tất để tránh ảnh hưởng ảnh PNG trong suốt.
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
      if (target instanceof HTMLImageElement) {
        target.dataset.imgState = 'loaded';
      }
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
      // Giữ logo hiển thị nếu ảnh lỗi hoặc đang chờ fallback nạp lại
      target.dataset.imgState = 'error';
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
        syncImageState(mutation.target);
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
