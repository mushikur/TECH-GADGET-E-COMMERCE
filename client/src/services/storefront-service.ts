import type { ApiSuccess, PaginationMeta } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export interface StorefrontTaxonomy {
  id: string;
  name: string;
  slug: string;
}

export interface StorefrontImage {
  assetId: string;
  url: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface StorefrontProduct {
  id: string;
  name: string;
  slug: string;
  sku: string;
  brand: StorefrontTaxonomy;
  category: StorefrontTaxonomy;
  subcategory?: StorefrontTaxonomy;
  shortDescription: string;
  images: StorefrontImage[];
  basePrice: number;
  salePrice?: number;
  availableStock: number;
  inStock: boolean;
  rating: number;
  reviewCount: number;
  hasVariants: boolean;
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
  createdAt: string;
}

export interface StorefrontProductDetail extends StorefrontProduct {
  fullDescription: string;
  specifications: Array<{ name: string; value: string }>;
  features: string[];
  warranty: { durationMonths: number; terms?: string } | null;
  videos: Array<{ url: string; label: string; type: string }>;
  reviews: Array<{ id: string; rating: number; title?: string; body: string; createdAt: string }>;
}

export async function getStorefrontProduct(slug: string) {
  const response = await apiClient.get<ApiSuccess<StorefrontProductDetail>>(`/products/${encodeURIComponent(slug)}`);
  return response.data.data;
}

interface ProductListResponse extends ApiSuccess<StorefrontProduct[]> {
  meta: { pagination: PaginationMeta };
}

export async function getStorefrontProducts() {
  const response = await apiClient.get<ProductListResponse>("/products", {
    params: { page: 1, limit: 50, sort: "newest" },
  });

  return { products: response.data.data, pagination: response.data.meta.pagination };
}
