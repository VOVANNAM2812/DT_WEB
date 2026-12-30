import React, { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ChevronUp } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const ScrollToTop: React.FC = () => {
  const { pathname, search, state } = useLocation();
  useEffect(() => {
    const locState = state as { scrollToProducts?: unknown; scrollToFilter?: unknown } | null;
    const hasScrollTarget =
      Boolean(locState?.scrollToProducts) ||
      Boolean(locState?.scrollToFilter) ||
      (pathname === '/' && search.includes('scroll=san-pham'));
    if (hasScrollTarget) return;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    // Chỉ cuộn lên đầu khi đổi trang (pathname), không cuộn khi đổi query bộ lọc
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  return null;
};

export const ScrollToTopButton: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 320);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleClick = () => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      className={`dt-scroll-top-btn ${visible ? 'is-visible' : ''}`}
      onClick={handleClick}
      aria-label="Cuộn lên đầu trang"
      title="Lên đầu trang"
      tabIndex={visible ? 0 : -1}
    >
      <ChevronUp size={22} strokeWidth={2.5} />
    </button>
  );
};

export const RequireCustomerAuth: React.FC = () => {
  const { currentCustomer, authLoading } = useStore();
  const location = useLocation();
  if (authLoading) return null;
  if (!currentCustomer) {
    return <Navigate to="/dang-nhap" state={{ from: location.pathname }} replace />;
  }
  return <Outlet />;
};

export const RequireAdminAuth: React.FC = () => {
  const { currentAdmin, authLoading } = useStore();
  const location = useLocation();
  if (authLoading) return null;
  if (!currentAdmin) {
    return <Navigate to="/admin/dang-nhap" state={{ from: location.pathname }} replace />;
  }
  return <Outlet />;
};
