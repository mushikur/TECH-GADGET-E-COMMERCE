import { apiClient } from "@/services/api-client";

export type ProductStatus = "draft" | "active" | "disabled" | "archived";
export interface ProductVariantRecord {
  id: string;
  attributes: Array<{ name: string; value: string }>;
  sku: string;
  barcode?: string;
  price: number;
  salePrice?: number;
  costPrice: number;
  stock: number;
  images: Array<{ asset: string; alt?: string; sortOrder: number }>;
  weightGrams?: number;
  dimensions?: { lengthCm?: number; widthCm?: number; heightCm?: number };
  status: "active" | "disabled";
}
export interface AdminProductRecord {
  id: string;
  name: string;
  slug: string;
  sku: string;
  barcode?: string;
  brand?: string | null;
  category?: string | null;
  subcategory?: string | null;
  shortDescription?: string;
  fullDescription?: string;
  specifications: Array<{ name: string; value: string }>;
  features: string[];
  warranty?: { durationMonths: number; terms?: string };
  images: Array<{ asset: string; alt?: string; sortOrder: number }>;
  videos: Array<{ asset: string; alt?: string; sortOrder: number }>;
  basePrice: number;
  salePrice?: number;
  costPrice: number;
  stock: number;
  weightGrams?: number;
  status: ProductStatus;
  featured: boolean;
  bestseller: boolean;
  newArrival: boolean;
  tags: string[];
  seo?: { title?: string; description?: string };
  deletedAt?: string;
  createdAt: string;
  updatedAt: string;
  variants: ProductVariantRecord[];
}

export interface ProductPayload {
  name: string; slug?: string; sku?: string; barcode?: string; brand?: string | null; category?: string | null; subcategory?: string | null;
  shortDescription?: string; fullDescription?: string; specifications: Array<{ name: string; value: string }>;
  features: string[]; warranty: { durationMonths: number; terms?: string }; images: Array<{ asset: string; alt?: string; sortOrder: number }>;
  videos: Array<{ asset: string; alt?: string; sortOrder: number }>; basePrice: number; salePrice?: number; costPrice: number; stock: number; weightGrams?: number;
  status: ProductStatus; featured: boolean; bestseller: boolean; newArrival: boolean; tags: string[]; seo: { title?: string; description?: string };
  variants: Array<Omit<ProductVariantRecord, "id" | "sku"> & { id?: string; sku?: string }>;
}

const unwrap = <T>(response: { data: { data: T } }) => response.data.data;

export const adminProductService = {
  async list(params: { page?: number; q?: string; status?: ProductStatus; deleted?: "true" | "false" | "all" } = {}) {
    const response = await apiClient.get("/admin/products", { params });
    return { items: response.data.data as AdminProductRecord[], pagination: response.data.meta.pagination as { page: number; limit: number; total: number; totalPages: number } };
  },
  async get(id: string) { return unwrap<AdminProductRecord>(await apiClient.get(`/admin/products/${id}`)); },
  async create(payload: ProductPayload) { return unwrap<AdminProductRecord>(await apiClient.post("/admin/products", payload)); },
  async update(id: string, payload: ProductPayload) { return unwrap<AdminProductRecord>(await apiClient.patch(`/admin/products/${id}`, payload)); },
  async action(id: string, action: "archive" | "restore" | "enable" | "disable" | "duplicate") { return unwrap<AdminProductRecord>(await apiClient.post(`/admin/products/${id}/${action}`)); },
  async remove(id: string) { return unwrap<{ id: string; deletedAt: string }>(await apiClient.delete(`/admin/products/${id}`)); },
};
