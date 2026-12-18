import type { ApiSuccess, PaginationMeta, StoreFooterSettings } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export interface AdminPage<T> { items: T[]; pagination: PaginationMeta; }
export interface DashboardSummary { products: number; activeProducts: number; orders: number; pendingOrders: number; customers: number; pendingReviews: number; revenue30d: number; recentOrders: AdminOrder[]; }
export interface AdminOrder {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  shipmentStatus: string;
  grandTotal: number;
  placedAt: string;
  itemCount: number;
  shippingAddressSnapshot?: {
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    area?: string;
    district?: string;
    division?: string;
    postalCode?: string;
  };
}
export interface AdminOrderDetail {
  id: string; invoiceNumber: string; orderNumber: string; status: string; placedAt: string; updatedAt: string; currency: "BDT";
  brand: { name: string; logo?: { url: string; alt: string; width?: number; height?: number } };
  customer: { id?: string; name: string; phone: string; email?: string; account?: { displayName: string; status: string } };
  address: { recipientName: string; phone: string; line1: string; line2?: string; area?: string; district?: string; division?: string; postalCode?: string; countryCode?: string };
  delivery: { ruleName: string; scope: string; locationLabel: string; baseFee: number; weightFee: number; fee: number; freeDeliveryApplied: boolean; etaMinDays: number; etaMaxDays: number };
  items: Array<{ id: string; productId: string; variantId?: string; name: string; sku: string; attributes: Array<{ name: string; value: string }>; quantity: number; unitPrice: number; lineTotal: number; image?: { url: string; alt?: string }; warranty?: { durationMonths?: number; terms?: string } }>;
  totals: { subtotal: number; discount: number; delivery: number; paymentCharge: number; tax: number; grandTotal: number };
  paymentMethod: { title: string; kind: string; mode: string }; paymentStatus: string;
  payments: Array<{ id: string; amount: number; method: string; provider?: string; mode: string; verification: string; status: string; providerReference?: string; createdAt: string; paidAt?: string }>;
  shipment?: { id: string; courier: string; provider: string; mode: "demo" | "live"; demo: boolean; creationState: string; status: string; trackingNumber?: string; consignmentId?: string; lastUpdate: string; history: Array<{ status: string; at: string; note?: string }> };
  returns: Array<{ id: string; returnNumber: string; status: string; reason: string; details: string; item: { productName: string; sku: string; quantity: number }; history: Array<{ status: string; at: string; note?: string }> }>;
  timeline: Array<{ type: "order" | "shipment"; status: string; at: string; note?: string }>;
  cancellation?: { at: string; reason: string };
}
export interface AdminCustomer { id: string; displayName: string; email?: string; phone?: string; status: "active" | "disabled"; createdAt: string; notes?: string; }
export interface AdminPayment { id: string; amount: number; method: string; provider?: string; mode: string; verification: string; status: string; createdAt: string; order?: { orderNumber: string; paymentStatus: string; status: string }; }
export interface AdminCoupon { id: string; code: string; description?: string; discountType: "percent" | "fixed"; value: number; minimumSubtotal: number; usageLimit?: number; usageCount: number; active: boolean; }
export interface AdminReview { id: string; rating: number; title?: string; body: string; status: "pending" | "approved" | "rejected"; verifiedPurchase: boolean; product?: { name: string; sku: string }; customer?: { displayName: string; email?: string }; }
export interface AdminLocalizedCopy { eyebrow?: string; title: string; description?: string; ctaLabel?: string; }
export interface AdminCmsItem { key: string; icon?: string; imageUrl?: string; ctaHref?: string; en: AdminLocalizedCopy; bn: AdminLocalizedCopy; }
export interface AdminCmsBlock {
  id: string; kind: "banner" | "homepage-section"; placement: string; title?: string; subtitle?: string; body?: string;
  sectionKey?: string; sectionType?: "hero" | "banner" | "product-section" | "category-section" | "brand-section" | "promotion" | "cta" | "testimonials" | "trust" | "newsletter";
  translations?: { en: AdminLocalizedCopy; bn: AdminLocalizedCopy }; items: AdminCmsItem[]; media?: string; ctaLabel?: string; ctaHref?: string;
  selection?: { source: "featured" | "new-arrival" | "bestseller" | "trending" | "flash" | "accessories" | "category" | "brand" | "manual"; category?: string; brand?: string; products: string[] };
  enabled: boolean; sortOrder: number; status: "draft" | "published" | "archived";
}
export type MediaPurpose = "product" | "product-gallery" | "brand-logo" | "category" | "hero" | "banner" | "promotion" | "homepage" | "favicon" | "general";
export interface AdminMediaVariant { key: string; format: "webp" | "avif"; width: number; height: number; sizeBytes: number; storageKey: string; publicUrl: string; }
export interface AdminMedia { id: string; kind: "image" | "video" | "document"; purpose?: MediaPurpose; originalName?: string; storageProvider: string; storageKey: string; publicUrl?: string; mimeType: string; sizeBytes: number; width?: number; height?: number; checksumSha256?: string; variants?: AdminMediaVariant[]; version?: number; alt?: string; status: "uploading" | "processing" | "ready" | "failed" | "archived"; failureReason?: string; createdAt?: string; }
export interface AdminPalette { primary?: string; primaryForeground?: string; secondary?: string; secondaryForeground?: string; accent?: string; background?: string; surface?: string; surfaceRaised?: string; text?: string; mutedText?: string; border?: string; success?: string; warning?: string; error?: string; }
export interface AdminTheme { mode?: "light" | "dark" | "system"; buttonStyle?: "soft" | "rounded" | "pill"; radiusPx?: number; fontKey?: "inter" | "system" | "bangla-friendly"; light?: AdminPalette; dark?: AdminPalette; }
export interface AdminSettings { id: string; siteName: string; logo?: string | null; logoDisplay?: "text" | "image-and-text" | "image-only"; favicon?: string | null; supportEmail?: string | null; contactPhone?: string | null; whatsappPhone?: string | null; footer?: StoreFooterSettings; defaultLocale: "en" | "bn"; showLanguageToggle?: boolean; currency: "BDT"; theme?: AdminTheme; }
export interface AdminNotification { id: string; subject?: string; body: string; status: string; createdAt: string; }
export interface AdminSearchResults { products: Array<{ _id: string; name: string; sku: string }>; orders: Array<{ _id: string; orderNumber: string }>; customers: Array<{ _id: string; displayName: string; email?: string }>; categories: Array<{ _id: string; name: string }>; brands: Array<{ _id: string; name: string }>; }
export interface AnalyticsMetrics { totalSales: number; paidRevenue: number; orders: number; productsSold: number; averageOrderValue: number; deliveryRevenue: number; discounts: number; cancelledOrders: number; refundedAmount: number; grossSales: number; productCost: number; grossProfit: number; profitMargin: number; }
export interface AnalyticsProduct { id: string; name: string; skus: string[]; quantity: number; revenue: number; profit: number; }
export interface AdminAnalytics {
  period: { days: 3 | 7 | 30; timezone: string; startDate: string; endDate: string; previousStartDate: string; previousEndDate: string };
  metrics: AnalyticsMetrics;
  comparison: { previous: AnalyticsMetrics; changePercent: Record<keyof AnalyticsMetrics, number | null> };
  daily: Array<{ date: string; sales: number; profit: number; orders: number }>;
  productPerformance: AnalyticsProduct[];
  topProducts: { bestSelling: AnalyticsProduct[]; highestRevenue: AnalyticsProduct[]; highestProfit: AnalyticsProduct[] };
  accountingRules: Array<{ key: string; label: string; description: string }>;
}
export interface CouponWrite { code: string; description?: string | undefined; discountType: "percent" | "fixed"; value: number; minimumSubtotal: number; usageLimit?: number | undefined; active: boolean; }
export type HomepageWrite = Omit<AdminCmsBlock, "id" | "title" | "subtitle" | "body" | "ctaLabel" | "media"> & { media?: string | null };
export type MediaWrite = Pick<AdminMedia, "kind" | "storageProvider" | "storageKey" | "mimeType" | "sizeBytes" | "status"> & { purpose: MediaPurpose; publicUrl?: string | undefined; width?: number; height?: number; alt?: string | undefined };

type PageResponse<T> = ApiSuccess<T[]> & { meta: { pagination: PaginationMeta } };
const unwrap = <T>(response: { data: ApiSuccess<T> }) => response.data.data;
const page = <T>(response: { data: PageResponse<T> }): AdminPage<T> => ({ items: response.data.data, pagination: response.data.meta.pagination });
const list = async <T>(path: string, params?: Record<string, unknown>) => page(await apiClient.get<PageResponse<T>>(`/admin/platform/${path}`, { params }));

export const adminPlatformService = {
  async dashboard() { return unwrap(await apiClient.get<ApiSuccess<DashboardSummary>>("/admin/platform/dashboard")); },
  async search(q: string) { return unwrap(await apiClient.get<ApiSuccess<AdminSearchResults>>("/admin/platform/search", { params: { q } })); },
  async notifications() { return unwrap(await apiClient.get<ApiSuccess<AdminNotification[]>>("/admin/platform/notifications")); },
  async readNotification(id: string) { return unwrap(await apiClient.patch<ApiSuccess<AdminNotification>>(`/admin/platform/notifications/${id}/read`)); },
  orders: (params?: Record<string, unknown>) => list<AdminOrder>("orders", params),
  async order(orderNumber: string) { return unwrap(await apiClient.get<ApiSuccess<AdminOrderDetail>>(`/admin/platform/orders/${orderNumber}`)); },
  async updateOrder(orderNumber: string, status: string, note?: string) { return unwrap(await apiClient.patch<ApiSuccess<AdminOrderDetail>>(`/admin/platform/orders/${orderNumber}`, { status, ...(note ? { note } : {}) })); },
  async cancelOrder(orderNumber: string, reason: string) { return unwrap(await apiClient.post<ApiSuccess<AdminOrderDetail>>(`/admin/platform/orders/${orderNumber}/cancel`, { reason })); },
  customers: (params?: Record<string, unknown>) => list<AdminCustomer>("customers", params),
  async updateCustomer(id: string, input: Partial<Pick<AdminCustomer, "displayName" | "status" | "notes">>) { return unwrap(await apiClient.patch<ApiSuccess<AdminCustomer>>(`/admin/platform/customers/${id}`, input)); },
  payments: (params?: Record<string, unknown>) => list<AdminPayment>("payments", params),
  coupons: (params?: Record<string, unknown>) => list<AdminCoupon>("coupons", params),
  async createCoupon(input: CouponWrite) { return unwrap(await apiClient.post<ApiSuccess<AdminCoupon>>("/admin/platform/coupons", input)); },
  async updateCoupon(id: string, input: Partial<CouponWrite>) { return unwrap(await apiClient.patch<ApiSuccess<AdminCoupon>>(`/admin/platform/coupons/${id}`, input)); },
  async deleteCoupon(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string; archived: boolean }>>(`/admin/platform/coupons/${id}`)); },
  reviews: (params?: Record<string, unknown>) => list<AdminReview>("reviews", params),
  async updateReview(id: string, status: AdminReview["status"]) { return unwrap(await apiClient.patch<ApiSuccess<AdminReview>>(`/admin/platform/reviews/${id}`, { status })); },
  async deleteReview(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/platform/reviews/${id}`)); },
  homepage: (params?: Record<string, unknown>) => list<AdminCmsBlock>("homepage", params),
  async createHomepage(input: HomepageWrite) { return unwrap(await apiClient.post<ApiSuccess<AdminCmsBlock>>("/admin/platform/homepage", input)); },
  async updateHomepage(id: string, input: Partial<HomepageWrite>) { return unwrap(await apiClient.patch<ApiSuccess<AdminCmsBlock>>(`/admin/platform/homepage/${id}`, input)); },
  async deleteHomepage(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/platform/homepage/${id}`)); },
  media: (params?: Record<string, unknown>) => list<AdminMedia>("media", params),
  async createMedia(input: MediaWrite) { return unwrap(await apiClient.post<ApiSuccess<AdminMedia>>("/admin/platform/media", input)); },
  async uploadMedia(file: File, purpose: MediaPurpose, alt?: string) { const body = new FormData(); body.append("file", file); body.append("purpose", purpose); if (alt) body.append("alt", alt); return unwrap(await apiClient.post<ApiSuccess<AdminMedia>>("/admin/platform/media/upload", body)); },
  async replaceMedia(id: string, file: File, purpose: MediaPurpose, alt?: string) { const body = new FormData(); body.append("file", file); body.append("purpose", purpose); if (alt) body.append("alt", alt); return unwrap(await apiClient.post<ApiSuccess<AdminMedia>>(`/admin/platform/media/${id}/replace`, body)); },
  async assignMedia(id: string, input: { targetType: "product-gallery" | "brand-logo" | "category-image" | "homepage-media" | "site-logo" | "favicon"; targetId?: string }) { return unwrap(await apiClient.post<ApiSuccess<{ assetId: string; targetType: string; targetId: string }>>(`/admin/platform/media/${id}/assign`, input)); },
  async updateMedia(id: string, input: Partial<AdminMedia>) { return unwrap(await apiClient.patch<ApiSuccess<AdminMedia>>(`/admin/platform/media/${id}`, input)); },
  async deleteMedia(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/platform/media/${id}`)); },
  async settings() { return unwrap(await apiClient.get<ApiSuccess<AdminSettings>>("/admin/platform/settings")); },
  async updateSettings(input: Partial<Pick<AdminSettings, "siteName" | "logo" | "logoDisplay" | "favicon" | "supportEmail" | "defaultLocale" | "showLanguageToggle" | "contactPhone" | "whatsappPhone" | "footer">>) { return unwrap(await apiClient.patch<ApiSuccess<AdminSettings>>("/admin/platform/settings", input)); },
  async updateTheme(input: AdminTheme) { return unwrap(await apiClient.patch<ApiSuccess<AdminSettings>>("/admin/platform/theme", input)); },
  async analytics(days: 3 | 7 | 30 = 7) { return unwrap(await apiClient.get<ApiSuccess<AdminAnalytics>>("/admin/platform/analytics", { params: { days } })); },
};
