import { Types } from "mongoose";

import { Brand, Category, InventoryMovement, Product, ProductVariant } from "../models/catalog.js";
import { MediaAsset } from "../models/experience.js";
import type { AdminProductListQuery } from "../validators/admin-product.validator.js";

const sortFields: Record<AdminProductListQuery["sort"], Record<string, 1 | -1>> = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  price_asc: { basePrice: 1, _id: 1 },
  price_desc: { basePrice: -1, _id: -1 },
  name_asc: { name: 1, _id: 1 },
};

export async function findAdminProducts(query: AdminProductListQuery) {
  const filter: Record<string, unknown> = {};
  if (query.deleted === "true") filter.deletedAt = { $ne: null };
  if (query.deleted === "false") filter.deletedAt = null;
  if (query.status) filter.status = query.status;
  if (query.q) {
    const escaped = query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { sku: { $regex: escaped, $options: "i" } },
      { barcode: { $regex: escaped, $options: "i" } },
    ];
  }
  const [items, total] = await Promise.all([
    Product.find(filter).sort(sortFields[query.sort]).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return { items, total };
}

export function findAdminProductById(id: string) {
  return Product.findById(id).select("+seedKey");
}

export function findVariantsForProduct(productId: string | Types.ObjectId) {
  return ProductVariant.find({ product: productId }).sort({ createdAt: 1 });
}

export async function referencesExist(input: {
  brand?: string;
  category?: string;
  subcategory?: string;
  mediaIds: string[];
}) {
  const [brand, categories, media] = await Promise.all([
    input.brand ? Brand.exists({ _id: input.brand }) : true,
    Category.find({ _id: { $in: [input.category, input.subcategory].filter(Boolean) } }).select("_id parent").lean(),
    MediaAsset.find({ _id: { $in: input.mediaIds }, status: "ready" }).select("_id kind").lean(),
  ]);
  return { brand: Boolean(brand), categories: new Map(categories.map(({ _id, parent }) => [String(_id), { parent: parent ? String(parent) : undefined }])), media };
}

export async function createInventoryMovement(input: {
  product: Types.ObjectId;
  variant?: Types.ObjectId;
  delta: number;
  quantityAfter: number;
  reason: "receipt" | "sale" | "return" | "adjustment";
  reference?: string;
  idempotencyKey?: string;
}) {
  return InventoryMovement.create({ ...input, balance: "stock" });
}
