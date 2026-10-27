import type { ApiSuccess } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export type CourierProviderCode = "steadfast" | "pathao" | "redx" | "other";
export type CourierStatus = "pending" | "shipment-created" | "picked-up" | "in-transit" | "out-for-delivery" | "delivered" | "failed" | "returned" | "cancelled";

export interface CourierConfiguration {
  id: string; code: CourierProviderCode; name: string; enabled: boolean; environment: "demo" | "live";
  baseUrl?: string; trackingUrlTemplate?: string; capabilities: string[]; credentialsConfigured: boolean;
  liveAdapter: { verified: false; reason: string };
}

export interface CourierShipment {
  id: string; orderId: string; courier: string; provider: CourierProviderCode; mode: "demo" | "live"; demo: boolean;
  creationState: "creating" | "created" | "failed" | "cancelled"; status: CourierStatus; consignmentId?: string; trackingNumber?: string;
  trackingUrl?: string; providerStatus?: string; failureReason?: string; history: Array<{ status: CourierStatus; at: string; note?: string; providerStatus?: string }>;
  lastUpdate: string;
}

export interface CourierConfigurationUpdate {
  name: string; enabled: boolean; environment: "demo" | "live"; baseUrl?: string; trackingUrlTemplate?: string;
  credentials?: Record<string, string>; clearCredentials?: boolean;
}

const data = <T>(response: { data: ApiSuccess<T> }) => response.data.data;

export const adminCourierService = {
  async configurations() { return data(await apiClient.get<ApiSuccess<CourierConfiguration[]>>("/admin/settings/couriers")); },
  async updateConfiguration(provider: CourierProviderCode, input: CourierConfigurationUpdate) {
    const credentials = input.credentials ? Object.fromEntries(Object.entries(input.credentials).filter(([, value]) => value.trim())) : undefined;
    return data(await apiClient.patch<ApiSuccess<CourierConfiguration>>(`/admin/settings/couriers/${provider}`, { ...input, credentials: credentials && Object.keys(credentials).length ? credentials : undefined }));
  },
  async shipmentForOrder(orderNumber: string) { return data(await apiClient.get<ApiSuccess<CourierShipment>>(`/admin/shipments/orders/${orderNumber}`)); },
  async createShipment(orderNumber: string, provider: CourierProviderCode, idempotencyKey: string) { return data(await apiClient.post<ApiSuccess<{ duplicate: boolean; shipment: CourierShipment }>>(`/admin/shipments/orders/${orderNumber}`, { provider, idempotencyKey })); },
  async cancelShipment(shipmentId: string) { return data(await apiClient.post<ApiSuccess<{ duplicate: boolean; shipment: CourierShipment }>>(`/admin/shipments/${shipmentId}/cancel`)); },
  async refreshShipment(shipmentId: string) { return data(await apiClient.post<ApiSuccess<CourierShipment>>(`/admin/shipments/${shipmentId}/refresh`)); },
  async demoStatus(shipmentId: string, status: CourierStatus) { return data(await apiClient.post<ApiSuccess<CourierShipment>>(`/admin/shipments/${shipmentId}/demo-status`, { status })); },
};

