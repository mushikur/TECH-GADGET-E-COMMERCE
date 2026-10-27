import type { ApiSuccess, PaginationMeta } from "@tech-commerce/shared";

import { apiClient } from "./api-client";
import type { StorefrontProduct } from "./storefront-service";

export type DiscoverySort = "relevance" | "newest" | "oldest" | "price_asc" | "price_desc" | "rating_desc" | "best_selling";
export interface DiscoveryFilters {
  page?: number | undefined; limit?: number | undefined; q?: string | undefined; category?: string | undefined; subcategory?: string | undefined; brand?: string | undefined;
  minPrice?: number | undefined; maxPrice?: number | undefined; minRating?: number | undefined; availability?: "in_stock" | "out_of_stock" | undefined;
  color?: string | undefined; storage?: string | undefined; ram?: string | undefined; capacity?: string | undefined; minWarrantyMonths?: number | undefined;
  minDiscountPercent?: number | undefined; sort?: DiscoverySort | undefined;
}
export interface FacetOption { id: string; name: string; slug: string; productCount: number; }
export interface CategoryFacet extends FacetOption { subcategories: FacetOption[]; }
export interface DiscoveryFacets {
  categories: CategoryFacet[];
  brands: FacetOption[];
  priceRange: { min: number; max: number };
  warrantyMonths: number[];
  attributes: { color: string[]; storage: string[]; ram: string[]; capacity: string[] };
}

interface ProductResponse extends ApiSuccess<StorefrontProduct[]> { meta: { pagination: PaginationMeta } }

export function compactDiscoveryParams(filters: DiscoveryFilters) {
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined && value !== ""));
}

export async function getDiscoveryProducts(filters: DiscoveryFilters) {
  const response = await apiClient.get<ProductResponse>("/products", { params: compactDiscoveryParams(filters) });
  return { products: response.data.data, pagination: response.data.meta.pagination };
}

export async function getDiscoveryFacets() {
  const response = await apiClient.get<ApiSuccess<DiscoveryFacets>>("/catalog/facets");
  return response.data.data;
}
