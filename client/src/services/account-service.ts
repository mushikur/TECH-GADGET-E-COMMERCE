import type { ApiSuccess, PaginationMeta } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export interface AccountOrderSummary {
  orderNumber: string; status: string; placedAt: string; itemCount: number; productNames: string[]; grandTotal: number;
  currency: "BDT"; paymentStatus: string; shipmentStatus: string; trackingNumber?: string;
}
export interface AccountTimelineEvent { type: string; status: string; at: string; label: string; note?: string }
export interface AccountOrderDetail {
  orderNumber: string; status: string; placedAt: string; currency: "BDT";
  items: Array<{ id: string; productId: string; variantId?: string; name: string; sku: string; attributes: Array<{ name: string; value: string }>; quantity: number; unitPrice: number; lineTotal: number; image?: { url: string; alt: string }; returnEligible: boolean }>;
  totals: { subtotal: number; discount: number; delivery: number; paymentCharge: number; tax: number; grandTotal: number };
  address: { name: string; phone: string; line1: string; line2?: string; area?: string; district?: string; division?: string; postalCode?: string };
  delivery: { ruleName: string; scope: string; locationLabel: string; fee: number; freeDeliveryApplied: boolean; etaMinDays: number; etaMaxDays: number };
  payment: { method: string; title: string; status: string; mode: string; verification: string; provider?: string; transactionId?: string };
  shipment: { status: string; courier?: string; provider?: string; mode?: string; demo: boolean; trackingNumber?: string; consignmentId?: string; lastUpdate: string };
  timeline: AccountTimelineEvent[];
}
export interface SavedAddress {
  id: string; label: string; recipientName: string; phone: string; locationId?: string; locationCode?: string; locationLabel?: string;
  line1: string; line2?: string; area?: string; district?: string; division?: string; postalCode?: string; isDefault: boolean;
}
export interface WishlistProduct { id: string; name: string; slug: string; sku: string; brand: string; price: number; originalPrice?: number; inStock: boolean; image?: { url: string; alt: string } }
export interface EligibleReview { productId: string; orderNumber: string; orderItemId: string; productName: string; sku: string; image?: { url: string; alt: string }; purchasedAt: string }
export interface CustomerReview { id: string; product: { _id: string; name: string; slug: string }; order: { _id: string; orderNumber: string }; rating: number; title?: string; body: string; status: string; verifiedPurchase: boolean; images: Array<{ _id: string; publicUrl?: string; alt?: string }>; createdAt: string; updatedAt: string }
export interface ReturnRequestRecord {
  id: string; returnNumber: string; orderNumber: string; item: { orderItemId: string; productName: string; sku: string; variantAttributes: Array<{ name: string; value: string }>; imageUrl?: string; quantity: number; unitPrice: number; lineTotal: number };
  reason: string; details: string; status: string; history: Array<{ status: string; at: string; note?: string; actorRole: string }>; createdAt: string; updatedAt: string;
  customer?: { _id: string; displayName: string; email?: string; phone?: string };
}
export interface SecuritySession { id: string; current: boolean; userAgent: string; lastUsedAt: string; createdAt: string; expiresAt: string }
export interface TrackingRecord { orderNumber: string; orderStatus: string; placedAt: string; shipment: { status: string; courier?: string; demo: boolean; trackingNumber?: string; timeline: Array<{ status: string; at: string; note?: string }>; lastUpdate: string } }

const data = <T>(response: { data: ApiSuccess<T> }) => response.data.data;

export const accountService = {
  async dashboard() { return data(await apiClient.get<ApiSuccess<{ summary: { orders: number; activeOrders: number; deliveredOrders: number; wishlistItems: number; reviews: number; activeReturns: number }; recentOrders: AccountOrderSummary[]; defaultAddress: SavedAddress | null }>>("/account/dashboard")); },
  async orders(page = 1, status?: string) { return data(await apiClient.get<ApiSuccess<{ items: AccountOrderSummary[]; pagination: PaginationMeta }>>("/account/orders", { params: { page, ...(status ? { status } : {}) } })); },
  async order(orderNumber: string) { return data(await apiClient.get<ApiSuccess<AccountOrderDetail>>(`/account/orders/${orderNumber}`)); },
  async tracking() { return data(await apiClient.get<ApiSuccess<TrackingRecord[]>>("/account/tracking")); },
  async wishlist() { return data(await apiClient.get<ApiSuccess<WishlistProduct[]>>("/account/wishlist")); },
  async saveWishlist(productId: string) { return data(await apiClient.put<ApiSuccess<WishlistProduct[]>>(`/account/wishlist/${productId}`)); },
  async removeWishlist(productId: string) { return data(await apiClient.delete<ApiSuccess<WishlistProduct[]>>(`/account/wishlist/${productId}`)); },
  async addresses() { return data(await apiClient.get<ApiSuccess<SavedAddress[]>>("/account/addresses")); },
  async createAddress(input: { label: string; recipientName: string; phone: string; locationId?: string; line1: string; line2?: string; postalCode?: string; isDefault?: boolean }) { return data(await apiClient.post<ApiSuccess<SavedAddress>>("/account/addresses", input)); },
  async updateAddress(id: string, input: Partial<{ label: string; recipientName: string; phone: string; locationId: string; line1: string; line2: string; postalCode: string; isDefault: boolean }>) { return data(await apiClient.patch<ApiSuccess<SavedAddress>>(`/account/addresses/${id}`, input)); },
  async deleteAddress(id: string) { await apiClient.delete(`/account/addresses/${id}`); },
  async eligibleReviews() { return data(await apiClient.get<ApiSuccess<EligibleReview[]>>("/account/reviews/eligible")); },
  async reviews(page = 1) { return data(await apiClient.get<ApiSuccess<{ items: CustomerReview[]; pagination: PaginationMeta }>>("/account/reviews", { params: { page } })); },
  async createReview(input: { productId: string; orderNumber: string; rating: number; title?: string; body: string; imageIds?: string[] }) { return data(await apiClient.post<ApiSuccess<{ id: string; status: string }>>("/account/reviews", { ...input, imageIds: input.imageIds ?? [] })); },
  async returns(page = 1) { return data(await apiClient.get<ApiSuccess<{ items: ReturnRequestRecord[]; pagination: PaginationMeta }>>("/account/returns", { params: { page } })); },
  async createReturn(input: { orderNumber: string; orderItemId: string; quantity: number; reason: string; details: string; imageIds?: string[] }) { return data(await apiClient.post<ApiSuccess<ReturnRequestRecord>>("/account/returns", { ...input, imageIds: input.imageIds ?? [] })); },
  async sessions() { return data(await apiClient.get<ApiSuccess<SecuritySession[]>>("/account/security/sessions")); },
  async revokeSession(sessionId: string) { await apiClient.delete(`/account/security/sessions/${sessionId}`); },
  async revokeOtherSessions() { return data(await apiClient.delete<ApiSuccess<{ revoked: number }>>("/account/security/sessions/others")); },
  async adminReturns(page = 1, status?: string) { return data(await apiClient.get<ApiSuccess<{ items: ReturnRequestRecord[]; pagination: PaginationMeta }>>("/admin/returns", { params: { page, ...(status ? { status } : {}) } })); },
  async updateAdminReturn(returnNumber: string, status: string, note?: string) { return data(await apiClient.patch<ApiSuccess<ReturnRequestRecord>>(`/admin/returns/${returnNumber}`, { status, ...(note ? { note } : {}) })); },
};
