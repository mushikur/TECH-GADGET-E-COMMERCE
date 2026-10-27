import type { ApiSuccess } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export interface PaymentSession {
  requiresPayment: boolean;
  payment: { attemptId?: string; provider: string; mode: "demo" | "live" | "not-applicable"; demo: boolean; amount?: number; currency?: string; status: string; verification: string; transactionId?: string };
  action?: { type: "demo" | "demo-existing" | "provider-pending"; attemptToken?: string; expiresAt?: string };
}
export interface PaymentStatus {
  orderNumber: string; orderStatus: string; paymentStatus: string; provider: string; mode: "demo" | "live" | "not-applicable";
  demo: boolean; verification: string; amount: number; currency: string; transactionId?: string;
}

const data = <T>(response: { data: ApiSuccess<T> }) => response.data.data;

export const paymentService = {
  async initiate(orderNumber: string, confirmationToken: string | undefined, idempotencyKey: string) {
    return data(await apiClient.post<ApiSuccess<PaymentSession>>(`/payments/${orderNumber}/initiate`, { idempotencyKey, ...(confirmationToken ? { confirmationToken } : {}) }));
  },
  async completeDemo(attemptToken: string, outcome: "success" | "failed" | "cancelled") {
    return data(await apiClient.post<ApiSuccess<{ duplicate: boolean; payment: PaymentSession["payment"] }>>("/payments/demo/complete", { attemptToken, outcome }));
  },
  async status(orderNumber: string, confirmationToken?: string) {
    return data(await apiClient.get<ApiSuccess<PaymentStatus>>(`/payments/${orderNumber}/status`, { params: confirmationToken ? { confirmationToken } : {} }));
  },
};
