import type { ApiSuccess } from "@tech-commerce/shared";
import { apiClient } from "./api-client";

export interface DeliveryZoneRecord { id: string; name: string; code: string; description?: string; active: boolean }
export interface DeliveryLocationRecord {
  id: string; code: string; label: string; division: string; district: string; area?: string;
  zone?: string | { _id?: string; id?: string; name: string; code: string }; active: boolean;
}
export interface WeightBracket { minWeightGrams: number; maxWeightGrams?: number; additionalFee: number }
export interface DeliveryRuleRecord {
  id: string; name: string; scope: "area" | "district" | "division" | "zone" | "default";
  zone?: string | { _id?: string; id?: string; name: string; code: string }; division?: string; district?: string; area?: string;
  fee: number; freeAbove?: number; weightBrackets: WeightBracket[]; etaMinDays: number; etaMaxDays: number; active: boolean;
}
export type DeliveryZonePayload = Omit<DeliveryZoneRecord, "id">;
export type DeliveryLocationPayload = Omit<DeliveryLocationRecord, "id" | "zone"> & { zone?: string };
export type DeliveryRulePayload = Omit<DeliveryRuleRecord, "id" | "zone"> & { zone?: string };

const data = <T>(response: { data: ApiSuccess<T> }) => response.data.data;
export const deliveryService = {
  async locations(q = "") { return data(await apiClient.get<ApiSuccess<DeliveryLocationRecord[]>>("/delivery/locations", { params: { q, limit: 30 } })); },
  async adminSettings() { return data(await apiClient.get<ApiSuccess<{ zones: DeliveryZoneRecord[]; locations: DeliveryLocationRecord[]; rules: DeliveryRuleRecord[] }>>("/admin/settings/delivery")); },
  async createZone(payload: DeliveryZonePayload) { return data(await apiClient.post<ApiSuccess<DeliveryZoneRecord>>("/admin/settings/delivery/zones", payload)); },
  async updateZone(id: string, payload: DeliveryZonePayload) { return data(await apiClient.patch<ApiSuccess<DeliveryZoneRecord>>(`/admin/settings/delivery/zones/${id}`, payload)); },
  async deleteZone(id: string) { return data(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/settings/delivery/zones/${id}`)); },
  async createLocation(payload: DeliveryLocationPayload) { return data(await apiClient.post<ApiSuccess<DeliveryLocationRecord>>("/admin/settings/delivery/locations", payload)); },
  async updateLocation(id: string, payload: DeliveryLocationPayload) { return data(await apiClient.patch<ApiSuccess<DeliveryLocationRecord>>(`/admin/settings/delivery/locations/${id}`, payload)); },
  async deleteLocation(id: string) { return data(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/settings/delivery/locations/${id}`)); },
  async createRule(payload: DeliveryRulePayload) { return data(await apiClient.post<ApiSuccess<DeliveryRuleRecord>>("/admin/settings/delivery/rules", payload)); },
  async updateRule(id: string, payload: DeliveryRulePayload) { return data(await apiClient.patch<ApiSuccess<DeliveryRuleRecord>>(`/admin/settings/delivery/rules/${id}`, payload)); },
  async deleteRule(id: string) { return data(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/settings/delivery/rules/${id}`)); },
};
