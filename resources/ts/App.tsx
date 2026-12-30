import React from 'react';
import {
  BrowserRouter,
  HashRouter,
  Navigate,
  Route,
  Routes,
  useParams,
} from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { CustomerLayout } from './components/CustomerLayout';
import {
  RequireAdminAuth,
  RequireCustomerAuth,
  ScrollToTop,
  ScrollToTopButton,
} from './components/RouteGuards';
import { HomePage } from './pages/HomePage';
import { ProductDetailPage } from './pages/ProductDetailPage';

function lazyPages<T extends Record<string, React.ComponentType>>(load: () => Promise<T>) {
  return (name: keyof T) => React.lazy(async () => ({ default: (await load())[name] }));
}

const catalogPages = lazyPages(() => import('./pages/CatalogPages'));
const SearchPage = catalogPages('SearchPage');

const cartCheckout = lazyPages(() => import('./pages/CartCheckoutPages'));
const CartPage = cartCheckout('CartPage');
const CheckoutPage = cartCheckout('CheckoutPage');
const OrderLookupPage = cartCheckout('OrderLookupPage');

const authPages = lazyPages(() => import('./pages/AuthPages'));
const ForgotPasswordPage = authPages('ForgotPasswordPage');
const LoginPage = authPages('LoginPage');
const RegisterPage = authPages('RegisterPage');

const accountPages = lazyPages(() => import('./pages/AccountPages'));
const AccountLayout = accountPages('AccountLayout');
const CustomerOrderDetailPage = accountPages('CustomerOrderDetailPage');
const CustomerOrdersPage = accountPages('CustomerOrdersPage');
const CustomerReviewsPage = accountPages('CustomerReviewsPage');
const ProfilePage = accountPages('ProfilePage');

const infoPages = lazyPages(() => import('./pages/InfoPages'));
const AboutPage = infoPages('AboutPage');
const ContactPage = infoPages('ContactPage');
const NotFoundPage = infoPages('NotFoundPage') as React.LazyExoticComponent<
  React.ComponentType<{ isAdmin?: boolean }>
>;
const PrivacyPolicyPage = infoPages('PrivacyPolicyPage');
const TermsPage = infoPages('TermsPage');

const FactoryPage = React.lazy(async () => ({
  default: (await import('./pages/FactoryPage')).FactoryPage,
}));

const AdminLayout = React.lazy(async () => ({
  default: (await import('./components/AdminLayout')).AdminLayout,
}));

const dashboard = lazyPages(() => import('./pages/admin/AdminAuthDashboard'));
const AdminDashboardPage = dashboard('AdminDashboardPage');
const AdminLoginPage = dashboard('AdminLoginPage');

const catalog = lazyPages(() => import('./pages/admin/AdminCatalogPages'));
const AdminBannerFormPage = catalog('AdminBannerFormPage');
const AdminBannersPage = catalog('AdminBannersPage');
const AdminCategoriesPage = catalog('AdminCategoriesPage');
const AdminCategoryFormPage = catalog('AdminCategoryFormPage');
const AdminProductFormPage = catalog('AdminProductFormPage');
const AdminProductsPage = catalog('AdminProductsPage');
const AdminPromotionFormPage = catalog('AdminPromotionFormPage');
const AdminPromotionsPage = catalog('AdminPromotionsPage');

const marketing = lazyPages(() => import('./pages/admin/AdminMarketing'));
const AdminVouchers = marketing('AdminVouchers');
const AdminFeatured = marketing('AdminFeatured');

const operations = lazyPages(() => import('./pages/admin/AdminOperationsPages'));
const AdminAccountFormPage = operations('AdminAccountFormPage');
const AdminAccountsPage = operations('AdminAccountsPage');
const AdminCustomerDetailPage = operations('AdminCustomerDetailPage');
const AdminCustomersPage = operations('AdminCustomersPage');
const AdminOrderConfirmPage = operations('AdminOrderConfirmPage');
const AdminOrderDetailPage = operations('AdminOrderDetailPage');
const AdminOrdersPage = operations('AdminOrdersPage');

// Load the spreadsheet library only when a warehouse screen is opened.
const AdminStockImportPage = React.lazy(async () => ({
  default: (await import('./pages/admin/AdminStockImportPage')).AdminStockImportPage,
}));

const useHashFallback =
  import.meta.env.VITE_HASH_ROUTER === 'true' ||
  (typeof window !== 'undefined' &&
    (window.location.protocol === 'file:' || window.location.hostname.endsWith('github.io')));

const RouterWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  useHashFallback ? (
    <HashRouter>{children}</HashRouter>
  ) : (
    <BrowserRouter basename="/">{children}</BrowserRouter>
  );

const LegacyCategoryRedirect: React.FC = () => {
  const { categoryId } = useParams<{ categoryId: string }>();
  return <Navigate to={categoryId ? `/?danh_muc=${encodeURIComponent(categoryId)}` : '/?scroll=san-pham'} replace />;
};

class RouteErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f6f7f5] p-6">
          <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 text-center shadow-sm">
            <h1 className="text-base font-bold text-red-700">Không thể tải trang</h1>
            <p className="mt-2 text-xs text-stone-600">
              {this.state.error.message || 'Đã xảy ra lỗi khi tải tài nguyên ứng dụng.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const App: React.FC = () => {
  return (
    <StoreProvider>
      <RouterWrapper>
        <ScrollToTop />
        <ScrollToTopButton />
        <RouteErrorBoundary>
        <React.Suspense fallback={null}>
          <Routes>
            {/* Khu vực khách hàng */}
            <Route element={<CustomerLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/gioi-thieu" element={<AboutPage />} />
              <Route path="/gioi-thieu/nha-may-yen-sao" element={<FactoryPage />} />
              <Route path="/lien-he" element={<ContactPage />} />

              <Route path="/san-pham" element={<Navigate to="/?scroll=san-pham" replace />} />
              <Route path="/san-pham/:categoryId" element={<LegacyCategoryRedirect />} />
              <Route path="/san-pham/:categoryId/:productId" element={<ProductDetailPage />} />

              <Route path="/tim-kiem" element={<SearchPage />} />
              <Route path="/gio-hang" element={<CartPage />} />
              <Route path="/thanh-toan" element={<CheckoutPage />} />
              <Route path="/tra-cuu-don-hang" element={<OrderLookupPage />} />

              <Route path="/dang-nhap" element={<LoginPage />} />
              <Route path="/dang-ky" element={<RegisterPage />} />
              <Route path="/quen-mat-khau" element={<ForgotPasswordPage />} />

              <Route element={<RequireCustomerAuth />}>
                <Route path="/thong-tin-khach-hang" element={<AccountLayout />}>
                  <Route index element={<Navigate to="thong-tin-ca-nhan" replace />} />
                  <Route path="thong-tin-ca-nhan" element={<ProfilePage />} />
                  <Route path="don-hang" element={<CustomerOrdersPage />} />
                  <Route path="don-hang/:orderCode" element={<CustomerOrderDetailPage />} />
                  <Route path="danh-gia" element={<CustomerReviewsPage />} />
                </Route>
              </Route>

              <Route path="/chinh-sach-bao-mat" element={<PrivacyPolicyPage />} />
              <Route path="/dieu-khoan-su-dung" element={<TermsPage />} />
              <Route path="/404" element={<NotFoundPage />} />
            </Route>

            {/* Khu vực quản trị */}
            <Route path="/admin/dang-nhap" element={<AdminLoginPage />} />
            <Route path="/admin" element={<RequireAdminAuth />}>
              <Route element={<AdminLayout />}>
                <Route index element={<Navigate to="tong-quan" replace />} />
                <Route path="tong-quan" element={<AdminDashboardPage />} />
                <Route path="quan-ly-san-pham" element={<AdminProductsPage />} />
                <Route path="quan-ly-san-pham/them" element={<AdminProductFormPage />} />
                <Route path="quan-ly-san-pham/:productId" element={<AdminProductFormPage />} />
                <Route path="nhap-hang" element={<Navigate to="/admin/quan-ly-kho" replace />} />
                <Route path="quan-ly-kho">
                  <Route index element={<AdminStockImportPage mode="overview" />} />
                  <Route path="dieu-chinh" element={<AdminStockImportPage mode="adjust" />} />
                  <Route path="nhap-kho" element={<AdminStockImportPage mode="import" />} />
                </Route>
                <Route path="quan-ly-danh-muc" element={<AdminCategoriesPage />} />
                <Route path="quan-ly-danh-muc/them" element={<AdminCategoryFormPage />} />
                <Route path="quan-ly-danh-muc/:categoryId" element={<AdminCategoryFormPage />} />
                <Route path="banner" element={<AdminBannersPage />} />
                <Route path="banner/them" element={<AdminBannerFormPage />} />
                <Route path="banner/:bannerId" element={<AdminBannerFormPage />} />
                <Route path="voucher" element={<AdminVouchers />} />
                <Route path="san-pham-noi-bat" element={<AdminFeatured />} />
                <Route path="khuyen-mai" element={<AdminPromotionsPage />} />
                <Route path="khuyen-mai/them" element={<AdminPromotionFormPage />} />
                <Route path="khuyen-mai/:promoId" element={<AdminPromotionFormPage />} />
                <Route path="xac-nhan-don" element={<AdminOrderConfirmPage />} />
                <Route path="don-hang" element={<AdminOrdersPage />} />
                <Route path="don-hang/:orderId" element={<AdminOrderDetailPage />} />
                <Route path="khach-hang" element={<AdminCustomersPage />} />
                <Route path="khach-hang/:customerId" element={<AdminCustomerDetailPage />} />
                <Route path="quan-tri-vien" element={<AdminAccountsPage />} />
                <Route path="quan-tri-vien/them" element={<AdminAccountFormPage />} />
                <Route path="quan-tri-vien/:adminId" element={<AdminAccountFormPage />} />
                <Route path="404" element={<NotFoundPage isAdmin />} />
                <Route path="*" element={<NotFoundPage isAdmin />} />
              </Route>
            </Route>

            {/* Wildcard fallback */}
            <Route element={<CustomerLayout />}>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </React.Suspense>
        </RouteErrorBoundary>
      </RouterWrapper>
    </StoreProvider>
  );
};

export default App;
