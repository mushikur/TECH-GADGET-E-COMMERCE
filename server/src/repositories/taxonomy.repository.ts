import { Types } from "mongoose";

import { Brand, Category, Product, ProductVariant } from "../models/catalog.js";
import type { TaxonomyListQuery } from "../validators/taxonomy.validator.js";

const safeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function listFilter(query: TaxonomyListQuery, supportsParent: boolean) {
  const filter: Record<string, unknown> = {};
  if (query.q) filter.$or = [{ name: { $regex: safeRegex(query.q), $options: "i" } }, { slug: { $regex: safeRegex(query.q), $options: "i" } }];
  if (query.status) filter.status = query.status;
  if (supportsParent && query.parent === "root") filter.parent = null;
  else if (supportsParent && query.parent !== "all") filter.parent = new Types.ObjectId(query.parent);
  return filter;
}

export async function findAdminCategories(query: TaxonomyListQuery) {
  const filter = listFilter(query, true);
  const [items, total] = await Promise.all([
    Category.find(filter).sort({ sortOrder: 1, name: 1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Category.countDocuments(filter),
  ]);
  return { items, total };
}

export async function findAdminBrands(query: TaxonomyListQuery) {
  const filter = listFilter(query, false);
  const [items, total] = await Promise.all([
    Brand.find(filter).sort({ name: 1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Brand.countDocuments(filter),
  ]);
  return { items, total };
}

export async function findPublicCatalogFacets() {
  const activeProduct = { status: "active" as const, deletedAt: null };
  const [categories, brands, categoryCounts, subcategoryCounts, brandCounts, priceRange, warrantyValues, attributes] = await Promise.all([
    Category.find({ status: "active" }).sort({ sortOrder: 1, name: 1 }).select("name slug parent sortOrder").lean(),
    Brand.find({ status: "active" }).sort({ name: 1 }).select("name slug").lean(),
    Product.aggregate<{ _id: Types.ObjectId; count: number }>([{ $match: activeProduct }, { $group: { _id: "$category", count: { $sum: 1 } } }]),
    Product.aggregate<{ _id: Types.ObjectId; count: number }>([{ $match: { ...activeProduct, subcategory: { $type: "objectId" } } }, { $group: { _id: "$subcategory", count: { $sum: 1 } } }]),
    Product.aggregate<{ _id: Types.ObjectId; count: number }>([{ $match: activeProduct }, { $group: { _id: "$brand", count: { $sum: 1 } } }]),
    Product.aggregate<{ min: number; max: number }>([{ $match: activeProduct }, { $project: { price: { $ifNull: ["$salePrice", "$basePrice"] } } }, { $group: { _id: null, min: { $min: "$price" }, max: { $max: "$price" } } }]),
    Product.distinct("warranty.durationMonths", activeProduct),
    ProductVariant.aggregate<{ _id: { name: string; value: string }; label: string }>([
      { $match: { status: "active" } },
      { $lookup: { from: Product.collection.name, localField: "product", foreignField: "_id", as: "_product" } },
      { $match: { "_product.status": "active", "_product.deletedAt": null } },
      { $unwind: "$attributes" },
      { $match: { "attributes.name": { $regex: /^(color|storage|ram|capacity)$/i } } },
      { $group: { _id: { name: { $toLower: "$attributes.name" }, value: { $toLower: "$attributes.value" } }, label: { $first: "$attributes.value" } } },
      { $sort: { "_id.name": 1, label: 1 } },
    ]),
  ]);
  return { categories, brands, categoryCounts, subcategoryCounts, brandCounts, priceRange: priceRange[0], warrantyValues, attributes };
}

export function findCategory(id: string) { return Category.findById(id); }
export function findBrand(id: string) { return Brand.findById(id); }
export function countCategoryChildren(id: string) { return Category.countDocuments({ parent: id }); }
export function countCategoryProducts(id: string) { return Product.countDocuments({ $or: [{ category: id }, { subcategory: id }] }); }
export function countBrandProducts(id: string) { return Product.countDocuments({ brand: id }); }
