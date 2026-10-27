import type { ApiSuccess, PaginationMeta } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export type TaxonomyStatus = "active" | "hidden";
export interface CategoryRecord { id: string; name: string; slug: string; parent?: string; description?: string; sortOrder: number; status: TaxonomyStatus; }
export interface BrandRecord { id: string; name: string; slug: string; description?: string; status: TaxonomyStatus; }
export interface CategoryPayload { name: string; slug: string; parent?: string | null; description?: string; sortOrder: number; status: TaxonomyStatus; }
export interface BrandPayload { name: string; slug: string; description?: string; status: TaxonomyStatus; }
interface ListResponse<T> extends ApiSuccess<T[]> { meta: { pagination: PaginationMeta } }

const unwrap = <T>(response: { data: ApiSuccess<T> }) => response.data.data;
export const taxonomyService = {
  async categories() { return (await apiClient.get<ListResponse<CategoryRecord>>("/admin/taxonomy/categories", { params: { limit: 100, parent: "all" } })).data.data; },
  async brands() { return (await apiClient.get<ListResponse<BrandRecord>>("/admin/taxonomy/brands", { params: { limit: 100 } })).data.data; },
  async createCategory(payload: CategoryPayload) { return unwrap(await apiClient.post<ApiSuccess<CategoryRecord>>("/admin/taxonomy/categories", payload)); },
  async updateCategory(id: string, payload: Partial<CategoryPayload>) { return unwrap(await apiClient.patch<ApiSuccess<CategoryRecord>>(`/admin/taxonomy/categories/${id}`, payload)); },
  async deleteCategory(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/taxonomy/categories/${id}`)); },
  async createBrand(payload: BrandPayload) { return unwrap(await apiClient.post<ApiSuccess<BrandRecord>>("/admin/taxonomy/brands", payload)); },
  async updateBrand(id: string, payload: Partial<BrandPayload>) { return unwrap(await apiClient.patch<ApiSuccess<BrandRecord>>(`/admin/taxonomy/brands/${id}`, payload)); },
  async deleteBrand(id: string) { return unwrap(await apiClient.delete<ApiSuccess<{ id: string }>>(`/admin/taxonomy/brands/${id}`)); },
};
