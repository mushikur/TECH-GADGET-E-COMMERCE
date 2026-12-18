import { PipelineStage, Types } from "mongoose";

import { Brand, Category, Product, ProductVariant } from "../models/catalog.js";
import { MediaAsset, Review } from "../models/experience.js";
import type { ProductListQuery } from "../validators/product.validator.js";

const publicFields = "name slug sku brand category subcategory shortDescription images basePrice salePrice stock reservedStock hasVariants featured bestseller newArrival createdAt";

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function searchTaxonomyIds(search: string) {
  const regex = new RegExp(escapeRegex(search), "i");
  const [brands, categories] = await Promise.all([
    Brand.find({ name: regex }).select("_id").limit(30).lean(),
    Category.find({ name: regex }).select("_id").limit(30).lean(),
  ]);
  return { brands: brands.map(({ _id }) => _id), categories: categories.map(({ _id }) => _id) };
}

function productSort(query: ProductListQuery): Record<string, 1 | -1> {
  switch (query.sort) {
    case "oldest": return { createdAt: 1, _id: 1 };
    case "price_asc":
    case "base_price_asc": return { _effectivePrice: 1, _id: 1 };
    case "price_desc":
    case "base_price_desc": return { _effectivePrice: -1, _id: -1 };
    case "rating_desc": return { _rating: -1, _reviewCount: -1, createdAt: -1 };
    case "best_selling": return { salesCount: -1, bestseller: -1, createdAt: -1 };
    case "name_asc": return { name: 1, _id: 1 };
    case "relevance": return query.q ? { _relevance: -1, createdAt: -1 } : { createdAt: -1, _id: -1 };
    default: return { createdAt: -1, _id: -1 };
  }
}

export async function findPublicProducts(query: ProductListQuery) {
  const match: Record<string, unknown> = { status: "active", deletedAt: null };
  if (query.category) match.category = new Types.ObjectId(query.category);
  if (query.subcategory) match.subcategory = new Types.ObjectId(query.subcategory);
  if (query.brand) match.brand = new Types.ObjectId(query.brand);
  if (query.featured !== undefined) match.featured = query.featured;
  if (query.minWarrantyMonths !== undefined) match["warranty.durationMonths"] = { $gte: query.minWarrantyMonths };

  const minPrice = query.minPrice ?? query.minBasePrice;
  const maxPrice = query.maxPrice ?? query.maxBasePrice;
  const effectivePrice = { $ifNull: ["$salePrice", "$basePrice"] };
  const expressions: Record<string, unknown>[] = [];
  if (minPrice !== undefined) expressions.push({ $gte: [effectivePrice, minPrice] });
  if (maxPrice !== undefined) expressions.push({ $lte: [effectivePrice, maxPrice] });
  if (query.minDiscountPercent !== undefined) {
    expressions.push({
      $gte: [
        { $cond: [{ $and: [{ $gt: ["$basePrice", 0] }, { $lt: ["$salePrice", "$basePrice"] }] }, { $multiply: [{ $divide: [{ $subtract: ["$basePrice", "$salePrice"] }, "$basePrice"] }, 100] }, 0] },
        query.minDiscountPercent,
      ],
    });
  }
  if (expressions.length) match.$expr = expressions.length === 1 ? expressions[0] : { $and: expressions };

  let escapedSearch: string | undefined;
  if (query.q) {
    const trimmed = query.q.trim();
    escapedSearch = escapeRegex(trimmed);
    const terms = [...new Set(trimmed.split(/\s+/).filter(Boolean))].slice(0, 6);
    const termClauses = await Promise.all(
      terms.map(async (term) => {
        const escapedTerm = escapeRegex(term);
        const taxonomy = await searchTaxonomyIds(term);
        return {
          $or: [
            { name: { $regex: escapedTerm, $options: "i" } },
            { slug: { $regex: escapedTerm, $options: "i" } },
            { sku: { $regex: escapedTerm, $options: "i" } },
            { shortDescription: { $regex: escapedTerm, $options: "i" } },
            { fullDescription: { $regex: escapedTerm, $options: "i" } },
            { tags: { $regex: escapedTerm, $options: "i" } },
            ...(taxonomy.brands.length ? [{ brand: { $in: taxonomy.brands } }] : []),
            ...(taxonomy.categories.length ? [{ category: { $in: taxonomy.categories } }, { subcategory: { $in: taxonomy.categories } }] : []),
          ],
        };
      }),
    );
    if (termClauses.length === 1) {
      match.$or = termClauses[0]!.$or;
    } else if (termClauses.length > 1) {
      match.$and = termClauses;
    }
  }

  const pipeline: PipelineStage[] = [
    { $match: match },
    { $lookup: { from: ProductVariant.collection.name, let: { productId: "$_id" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$product", "$$productId"] }, { $eq: ["$status", "active"] }] } } }], as: "_activeVariants" } },
    { $lookup: { from: Review.collection.name, let: { productId: "$_id" }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$product", "$$productId"] }, { $eq: ["$status", "approved"] }] } } }, { $group: { _id: null, rating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } }], as: "_ratingSummary" } },
    {
      $addFields: {
        _effectivePrice: effectivePrice,
        _availableStock: { $cond: ["$hasVariants", { $sum: { $map: { input: "$_activeVariants", as: "variant", in: { $cond: [{ $gt: ["$$variant.stock", "$$variant.reservedStock"] }, { $subtract: ["$$variant.stock", "$$variant.reservedStock"] }, 0] } } } }, { $cond: [{ $gt: ["$stock", "$reservedStock"] }, { $subtract: ["$stock", "$reservedStock"] }, 0] }] },
        _rating: { $ifNull: [{ $arrayElemAt: ["$_ratingSummary.rating", 0] }, 0] },
        _reviewCount: { $ifNull: [{ $arrayElemAt: ["$_ratingSummary.reviewCount", 0] }, 0] },
        ...(escapedSearch ? { _relevance: { $switch: { branches: [
          { case: { $eq: [{ $toLower: "$sku" }, query.q!.toLowerCase()] }, then: 100 },
          { case: { $eq: [{ $toLower: "$name" }, query.q!.toLowerCase()] }, then: 90 },
          { case: { $regexMatch: { input: "$name", regex: `^${escapedSearch}`, options: "i" } }, then: 70 },
          { case: { $regexMatch: { input: "$name", regex: escapedSearch, options: "i" } }, then: 50 },
        ], default: 20 } } } : {}),
      },
    },
  ];

  const postMatch: Record<string, unknown>[] = [];
  if (query.minRating !== undefined) postMatch.push({ _rating: { $gte: query.minRating } });
  if (query.availability === "in_stock") postMatch.push({ _availableStock: { $gt: 0 } });
  if (query.availability === "out_of_stock") postMatch.push({ _availableStock: 0 });
  const attributeFilters = [["Color", query.color], ["Storage", query.storage], ["RAM", query.ram], ["Capacity", query.capacity]].filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (attributeFilters.length) {
    const requiredAttributes = attributeFilters.map(([name, value]) => ({
      $elemMatch: { name: { $regex: `^${escapeRegex(name)}$`, $options: "i" }, value: { $regex: `^${escapeRegex(value)}$`, $options: "i" } },
    }));
    postMatch.push({ _activeVariants: { $elemMatch: { attributes: { $all: requiredAttributes } } } });
  }
  if (postMatch.length) pipeline.push({ $match: postMatch.length === 1 ? postMatch[0]! : { $and: postMatch } });

  pipeline.push(
    { $sort: productSort(query) },
    { $facet: { items: [{ $skip: (query.page - 1) * query.limit }, { $limit: query.limit }, { $project: { name: 1, slug: 1, sku: 1, brand: 1, category: 1, subcategory: 1, shortDescription: 1, images: 1, basePrice: 1, salePrice: 1, stock: 1, reservedStock: 1, hasVariants: 1, featured: 1, bestseller: 1, newArrival: 1, createdAt: 1 } }], count: [{ $count: "total" }] } },
  );

  const [result] = await Product.aggregate<{ items: Array<Record<string, unknown>>; count: Array<{ total: number }> }>(pipeline);
  return { items: result?.items ?? [], total: result?.count[0]?.total ?? 0 };
}

export function findPublicProductBySlug(slug: string) {
  return Product.findOne({ slug, status: "active", deletedAt: null }).select(`${publicFields} fullDescription specifications features warranty videos`).lean();
}

export async function findProductSharePreview(slug: string, variantId?: string, photoId?: string) {
  const product = await Product.findOne({ slug, status: "active", deletedAt: null }).select("name shortDescription images hasVariants").lean();
  if (!product) return null;

  const variant = variantId && product.hasVariants
    ? await ProductVariant.findOne({ _id: variantId, product: product._id, status: "active" }).select("images").lean()
    : null;
  const imageIds = [...new Set([...(variant?.images ?? []), ...(product.images ?? [])].map(({ asset }) => String(asset)))];
  const priority = photoId && imageIds.includes(photoId) ? [photoId, ...imageIds.filter((id) => id !== photoId)] : imageIds;
  const images = priority.length ? await MediaAsset.find({ _id: { $in: priority }, kind: "image", status: "ready" }).select("publicUrl alt").lean() : [];
  const readyImages = new Map(images.map((image) => [String(image._id), image]));
  const selected = priority.find((id) => Boolean(readyImages.get(id)?.publicUrl));
  return {
    name: product.name,
    description: product.shortDescription ?? "",
    variantId: variant ? String(variant._id) : undefined,
    photoId: selected,
    image: selected ? readyImages.get(selected) : undefined,
  };
}

export const findPublicReviews = (productId: Types.ObjectId) => Review.find({ product: productId, status: "approved" })
  .select("rating title body createdAt").sort({ createdAt: -1 }).limit(10).lean();

export async function findPublicProductContext(products: Array<{ _id: unknown; brand: unknown; category: unknown; subcategory?: unknown; images?: Array<{ asset: unknown }> }>) {
  const productIds = products.map((product) => product._id);
  const brandIds = [...new Set(products.flatMap((product) => (product.brand ? [String(product.brand)] : [])))];
  const categoryIds = [...new Set(products.flatMap((product) => [product.category, product.subcategory].filter(Boolean).map(String)))];
  const assetIds = [...new Set(products.flatMap((product) => product.images?.map((image) => String(image.asset)) ?? []))];

  const [brands, categories, media, variantStock, ratings] = await Promise.all([
    Brand.find({ _id: { $in: brandIds } }).select("name slug").lean(),
    Category.find({ _id: { $in: categoryIds } }).select("name slug").lean(),
    MediaAsset.find({ _id: { $in: assetIds }, status: "ready" }).select("publicUrl alt width height kind mimeType").lean(),
    ProductVariant.aggregate<{ _id: Types.ObjectId; availableStock: number }>([{ $match: { product: { $in: productIds }, status: "active" } }, { $group: { _id: "$product", availableStock: { $sum: { $cond: [{ $gt: ["$stock", "$reservedStock"] }, { $subtract: ["$stock", "$reservedStock"] }, 0] } } } }]),
    Review.aggregate<{ _id: Types.ObjectId; rating: number; reviewCount: number }>([{ $match: { product: { $in: productIds }, status: "approved" } }, { $group: { _id: "$product", rating: { $avg: "$rating" }, reviewCount: { $sum: 1 } } }]),
  ]);

  return {
    brands: new Map(brands.map((brand) => [String(brand._id), { id: String(brand._id), name: brand.name, slug: brand.slug }])),
    categories: new Map(categories.map((category) => [String(category._id), { id: String(category._id), name: category.name, slug: category.slug }])),
    media: new Map(media.map((asset) => [String(asset._id), { id: String(asset._id), url: asset.publicUrl, alt: asset.alt, width: asset.width, height: asset.height, kind: asset.kind, mimeType: asset.mimeType }])),
    variantStock: new Map(variantStock.map((item) => [String(item._id), item.availableStock])),
    ratings: new Map(ratings.map((item) => [String(item._id), { rating: item.rating, reviewCount: item.reviewCount }])),
  };
}
