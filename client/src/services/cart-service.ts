import type { ApiSuccess, CheckoutDeliveryArea } from "@tech-commerce/shared";

import { apiClient } from "./api-client";
import type { StorefrontImage } from "./storefront-service";

export interface CartImage { url: string; alt: string; width?: number; height?: number }
export interface CartAttribute { name: string; value: string }
export interface CartLine {
  id: string; productId: string; variantId?: string; productName: string; sku: string; attributes: CartAttribute[];
  quantity: number; unitPrice: number; lineTotal: number; availableStock: number; available: boolean; issue?: string; image?: CartImage;
}
export interface CartCoupon { id: string; code: string; valid: boolean; message?: string }
export interface CartState {
  id: string; items: CartLine[]; itemCount: number; subtotal: number; discount: number; totalBeforeDelivery: number;
  coupon?: CartCoupon; valid: boolean;
}
export type PaymentMethodCode = "cash-on-delivery" | "bkash" | "nagad" | "sslcommerz" | "other-gateway";
export interface PaymentMethodOption { code: PaymentMethodCode; label: string; kind: "cash-on-delivery" | "manual-wallet" | "gateway"; mode: "demo" | "live" | "not-applicable"; demo: boolean; instructions?: string }
export type CheckoutLocation = { deliveryArea: CheckoutDeliveryArea } | { locationId: string } | { districtCode: string; area: string };
export type CheckoutAddress = CheckoutLocation & {
  name: string; phone: string; email?: string;
  address: string; addressLine2?: string; postalCode?: string;
};
export interface CheckoutQuote {
  subtotal: number; discount: number; deliveryCharge: number; paymentCharge: number; grandTotal: number;
  coupon?: CartCoupon;
  delivery: { ruleId: string; ruleName: string; scope: string; fee: number; baseFee: number; weightFee: number; freeDeliveryApplied: boolean; totalWeightGrams?: number; locationLabel: string; etaMinDays: number; etaMaxDays: number };
  paymentMethod: PaymentMethodOption; availablePaymentMethods: PaymentMethodOption[];
}
export interface QuickOrderItem { productId: string; variantId?: string; quantity: number }
export interface OrderConfirmation {
  orderNumber: string; status: string; placedAt: string;
  customer: { name: string; phone: string; email?: string };
  address: { line1: string; line2?: string; area?: string; district?: string; division?: string };
  items: Array<{ name: string; sku: string; attributes: CartAttribute[]; quantity: number; unitPrice: number; lineTotal: number; image?: { url: string; alt?: string } }>;
  totals: { subtotal: number; discount: number; deliveryCharge: number; paymentCharge: number; grandTotal: number };
  delivery: { scope: string; locationLabel: string; zoneName?: string; freeDeliveryApplied: boolean; etaMinDays: number; etaMaxDays: number };
  payment: { method: PaymentMethodCode; status: string; mode: "demo" | "live" | "not-applicable"; demo: boolean; verification: "unverified" | "demo-simulated" | "live-verified"; provider?: string };
  tracking: { status: string; courier?: string; provider?: string; mode?: "demo" | "live"; demo: boolean; trackingNumber?: string; consignmentId?: string };
}
export interface PurchaseOption { id: string; sku: string; attributes: CartAttribute[]; price: number; originalPrice?: number; availableStock: number; inStock: boolean; images?: StorefrontImage[] }
export interface PurchaseOptions { productId: string; productName: string; hasVariants: boolean; options: PurchaseOption[]; price?: number; availableStock?: number; image?: CartImage }

const data = <T>(response: { data: ApiSuccess<T> }) => response.data.data;

export const cartService = {
  async get() { return data(await apiClient.get<ApiSuccess<CartState>>("/cart")); },
  async add(productId: string, quantity = 1, variantId?: string) { return data(await apiClient.post<ApiSuccess<CartState>>("/cart/items", { productId, quantity, ...(variantId ? { variantId } : {}) })); },
  async update(itemId: string, quantity: number) { return data(await apiClient.patch<ApiSuccess<CartState>>(`/cart/items/${itemId}`, { quantity })); },
  async remove(itemId: string) { return data(await apiClient.delete<ApiSuccess<CartState>>(`/cart/items/${itemId}`)); },
  async applyCoupon(code: string) { return data(await apiClient.put<ApiSuccess<CartState>>("/cart/coupon", { code })); },
  async removeCoupon() { return data(await apiClient.delete<ApiSuccess<CartState>>("/cart/coupon")); },
  async purchaseOptions(productId: string) { return data(await apiClient.get<ApiSuccess<PurchaseOptions>>(`/cart/purchase-options/${productId}`)); },
  async options() { return data(await apiClient.get<ApiSuccess<{ guestCheckoutEnabled: boolean; paymentMethods: PaymentMethodOption[]; deliveryAreas: Array<{ area: CheckoutDeliveryArea; fee: number | null }> }>>("/checkout/options")); },
  async quote(location: CheckoutLocation, paymentMethod: PaymentMethodCode, quickOrder?: QuickOrderItem, couponCode?: string) {
    return data(await apiClient.post<ApiSuccess<CheckoutQuote>>("/checkout/quote", { location, paymentMethod, ...(quickOrder ? { quickOrder } : {}), ...(couponCode ? { couponCode } : {}) }));
  },
  async placeOrder(input: { address: CheckoutAddress; paymentMethod: PaymentMethodCode; idempotencyKey: string; customerNote?: string; quickOrder?: QuickOrderItem; couponCode?: string }) {
    return data(await apiClient.post<ApiSuccess<{ order: OrderConfirmation; confirmationToken: string; duplicate: boolean }>>("/checkout/orders", input));
  },
  async confirmation(orderNumber: string, token?: string) { return data(await apiClient.get<ApiSuccess<OrderConfirmation>>(`/checkout/orders/${orderNumber}`, { params: token ? { token } : {} })); },
  async tracking(orderNumber: string, phone: string) { return data(await apiClient.post<ApiSuccess<{
    orderNumber: string; orderStatus: string; placedAt: string; deliveryEstimate: { minDays: number; maxDays: number };
    shipment: { status: string; courier?: string; provider?: string; mode?: "demo" | "live"; demo: boolean; trackingNumber?: string; consignmentId?: string; timeline: Array<{ status: string; at: string; note?: string }>; lastUpdate: string };
  }>>("/checkout/tracking", { orderNumber, phone })); },
};
