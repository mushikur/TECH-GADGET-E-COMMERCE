import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router";

import { LoadingState } from "@/components/states/loading-state";
import { RouteErrorState } from "@/components/states/route-error-state";
import { AppLayout } from "@/layouts/app-layout";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { AccountLayout } from "@/layouts/account-layout";
import { AdminLayout } from "@/layouts/admin-layout";

const HomePage = lazy(() =>
  import("@/pages/home-page").then((module) => ({ default: module.HomePage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/not-found-page").then((module) => ({ default: module.NotFoundPage })),
);
const DesignSystemPage = lazy(() =>
  import("@/pages/design-system-page").then((module) => ({ default: module.DesignSystemPage })),
);
const AuthPage = lazy(() => import("@/pages/auth-page").then((module) => ({ default: module.AuthPage })));
const ResetPasswordPage = lazy(() => import("@/pages/reset-password-page").then((module) => ({ default: module.ResetPasswordPage })));
const AdminProductsPage = lazy(() => import("@/pages/admin-products-page").then((module) => ({ default: module.AdminProductsPage })));
const AdminProductFormPage = lazy(() => import("@/pages/admin-product-form-page").then((module) => ({ default: module.AdminProductFormPage })));
const ShopPage = lazy(() => import("@/pages/shop-page").then((module) => ({ default: module.ShopPage })));
const ProductPage = lazy(() => import("@/pages/product-page").then((module) => ({ default: module.ProductPage })));
const AdminTaxonomyPage = lazy(() => import("@/pages/admin-taxonomy-page").then((module) => ({ default: module.AdminTaxonomyPage })));
const AdminCheckoutSettingsPage = lazy(() => import("@/pages/admin-checkout-settings-page").then((module) => ({ default: module.AdminCheckoutSettingsPage })));
const AdminDeliverySettingsPage = lazy(() => import("@/pages/admin-delivery-settings-page").then((module) => ({ default: module.AdminDeliverySettingsPage })));
const AdminCourierSettingsPage = lazy(() => import("@/pages/admin-courier-settings-page").then((module) => ({ default: module.AdminCourierSettingsPage })));
const CartPage = lazy(() => import("@/pages/cart-page").then((module) => ({ default: module.CartPage })));
const CheckoutPage = lazy(() => import("@/pages/checkout-page").then((module) => ({ default: module.CheckoutPage })));
const OrderConfirmationPage = lazy(() => import("@/pages/order-confirmation-page").then((module) => ({ default: module.OrderConfirmationPage })));
const PaymentPage = lazy(() => import("@/pages/payment-page").then((module) => ({ default: module.PaymentPage })));
const TrackingPage = lazy(() => import("@/pages/tracking-page").then((module) => ({ default: module.TrackingPage })));
const AccountDashboardPage = lazy(() => import("@/pages/account-dashboard-page").then((module) => ({ default: module.AccountDashboardPage })));
const AccountProfilePage = lazy(() => import("@/pages/account-profile-page").then((module) => ({ default: module.AccountProfilePage })));
const AccountOrdersPage = lazy(() => import("@/pages/account-orders-page").then((module) => ({ default: module.AccountOrdersPage })));
const AccountOrderDetailPage = lazy(() => import("@/pages/account-order-detail-page").then((module) => ({ default: module.AccountOrderDetailPage })));
const AccountTrackingPage = lazy(() => import("@/pages/account-tracking-page").then((module) => ({ default: module.AccountTrackingPage })));
const AccountWishlistPage = lazy(() => import("@/pages/account-wishlist-page").then((module) => ({ default: module.AccountWishlistPage })));
const AccountAddressesPage = lazy(() => import("@/pages/account-addresses-page").then((module) => ({ default: module.AccountAddressesPage })));
const AccountReviewsPage = lazy(() => import("@/pages/account-reviews-page").then((module) => ({ default: module.AccountReviewsPage })));
const AccountReturnsPage = lazy(() => import("@/pages/account-returns-page").then((module) => ({ default: module.AccountReturnsPage })));
const AccountSecurityPage = lazy(() => import("@/pages/account-security-page").then((module) => ({ default: module.AccountSecurityPage })));
const AdminReturnsPage = lazy(() => import("@/pages/admin-returns-page").then((module) => ({ default: module.AdminReturnsPage })));
const AdminDashboardPage = lazy(() => import("@/pages/admin-dashboard-page").then((module) => ({ default: module.AdminDashboardPage })));
const AdminPlatformPage = lazy(() => import("@/pages/admin-platform-page").then((module) => ({ default: module.AdminPlatformPage })));
const AdminOrderDetailPage = lazy(() => import("@/pages/admin-order-detail-page").then((module) => ({ default: module.AdminOrderDetailPage })));
const AdminInvoicePage = lazy(() => import("@/pages/admin-invoice-page").then((module) => ({ default: module.AdminInvoicePage })));

const suspense = (element: ReactNode) => <Suspense fallback={<PageFallback />}>{element}</Suspense>;

function PageFallback() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center px-5 lg:px-8">
      <LoadingState />
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    errorElement: <RouteErrorState />,
    children: [
      {
        index: true,
        element: (
          <Suspense fallback={<PageFallback />}>
            <HomePage />
          </Suspense>
        ),
      },
      {
        path: "design-system",
        element: (
          <Suspense fallback={<PageFallback />}>
            <DesignSystemPage />
          </Suspense>
        ),
      },
      { path: "shop", element: suspense(<ShopPage />) },
      { path: "products/:slug", element: suspense(<ProductPage />) },
      { path: "cart", element: suspense(<CartPage />) },
      { path: "checkout", element: suspense(<CheckoutPage />) },
      { path: "order-confirmation/:orderNumber", element: suspense(<OrderConfirmationPage />) },
      { path: "payment/:orderNumber", element: suspense(<PaymentPage />) },
      { path: "track-order", element: suspense(<TrackingPage />) },
      { path: "login", element: suspense(<AuthPage />) },
      { path: "register", element: suspense(<AuthPage mode="register" />) },
      { path: "forgot-password", element: suspense(<AuthPage mode="forgot" />) },
      { path: "reset-password", element: suspense(<ResetPasswordPage />) },
      { path: "admin/login", element: suspense(<AuthPage admin />) },
      {
        path: "account",
        element: <ProtectedRoute><AccountLayout /></ProtectedRoute>,
        children: [
          { index: true, element: suspense(<AccountDashboardPage />) },
          { path: "profile", element: suspense(<AccountProfilePage />) },
          { path: "orders", element: suspense(<AccountOrdersPage />) },
          { path: "orders/:orderNumber", element: suspense(<AccountOrderDetailPage />) },
          { path: "tracking", element: suspense(<AccountTrackingPage />) },
          { path: "wishlist", element: suspense(<AccountWishlistPage />) },
          { path: "addresses", element: suspense(<AccountAddressesPage />) },
          { path: "reviews", element: suspense(<AccountReviewsPage />) },
          { path: "returns", element: suspense(<AccountReturnsPage />) },
          { path: "security", element: suspense(<AccountSecurityPage />) },
        ],
      },
      {
        path: "*",
        element: (
          <Suspense fallback={<PageFallback />}>
            <NotFoundPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: "/admin/orders/:orderNumber/invoice",
    element: <ProtectedRoute admin>{suspense(<AdminInvoicePage />)}</ProtectedRoute>,
    errorElement: <RouteErrorState />,
  },
  {
    path: "/admin",
    element: <ProtectedRoute admin><AdminLayout /></ProtectedRoute>,
    errorElement: <RouteErrorState />,
    children: [
      { index: true, element: suspense(<AdminDashboardPage />) },
      { path: "products", element: suspense(<AdminProductsPage />) },
      { path: "products/new", element: suspense(<AdminProductFormPage />) },
      { path: "products/:id/edit", element: suspense(<AdminProductFormPage />) },
      { path: "categories", element: suspense(<AdminTaxonomyPage section="categories" />) },
      { path: "brands", element: suspense(<AdminTaxonomyPage section="brands" />) },
      { path: "taxonomy", element: suspense(<AdminTaxonomyPage />) },
      { path: "orders", element: suspense(<AdminPlatformPage kind="orders" />) },
      { path: "orders/:orderNumber", element: suspense(<AdminOrderDetailPage />) },
      { path: "customers", element: suspense(<AdminPlatformPage kind="customers" />) },
      { path: "payments", element: suspense(<AdminPlatformPage kind="payments" />) },
      { path: "courier", element: suspense(<AdminCourierSettingsPage />) },
      { path: "coupons", element: suspense(<AdminPlatformPage kind="coupons" />) },
      { path: "reviews", element: suspense(<AdminPlatformPage kind="reviews" />) },
      { path: "media", element: suspense(<AdminPlatformPage kind="media" />) },
      { path: "homepage", element: suspense(<AdminPlatformPage kind="homepage" />) },
      { path: "theme", element: <Navigate to="/admin/settings?tab=theme" replace /> },
      { path: "analytics", element: suspense(<AdminPlatformPage kind="analytics" />) },
      { path: "settings", element: suspense(<AdminPlatformPage kind="settings" />) },
      { path: "settings/checkout", element: suspense(<AdminCheckoutSettingsPage />) },
      { path: "settings/delivery", element: suspense(<AdminDeliverySettingsPage />) },
      { path: "settings/couriers", element: suspense(<AdminCourierSettingsPage />) },
      { path: "returns", element: suspense(<AdminReturnsPage />) },
    ],
  },
]);

