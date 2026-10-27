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

interface ProductListResponse extends ApiSuccess<StorefrontProduct[]> {
  meta: { pagination: PaginationMeta };
}

export async function getStorefrontProducts() {
  const response = await apiClient.get<ProductListResponse>("/products", {
    params: { page: 1, limit: 50, sort: "newest" },
  });

  return { products: response.data.data, pagination: response.data.meta.pagination };
}
