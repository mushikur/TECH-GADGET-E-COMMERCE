import { findPublicProductBySlug, findPublicProductContext, findPublicProducts, findPublicReviews } from "../repositories/product.repository.js";
import { AppError } from "../utils/app-error.js";
import { paginationMeta } from "../utils/pagination.js";
import type { ProductListQuery } from "../validators/product.validator.js";

type PublicProduct = NonNullable<Awaited<ReturnType<typeof findPublicProductBySlug>>> | {
  _id: unknown; name: string; slug: string; sku: string; brand: unknown; category: unknown; subcategory?: unknown;
  shortDescription?: string; images: Array<{ asset: unknown; alt?: string | null }>; basePrice: number; salePrice?: number;
  stock: number; reservedStock: number; hasVariants: boolean; featured: boolean; bestseller: boolean; newArrival: boolean; createdAt: Date | string;
};
type PublicProductContext = Awaited<ReturnType<typeof findPublicProductContext>>;

function toPublicProduct(product: PublicProduct, context: PublicProductContext) {
  const productId = String(product._id);
  const availableStock = product.hasVariants
    ? (context.variantStock.get(productId) ?? 0)
    : Math.max(0, product.stock - product.reservedStock);
  const rating = context.ratings.get(productId);

  return {
    id: productId,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    brand: (product.brand ? context.brands.get(String(product.brand)) : undefined) ?? { id: product.brand ? String(product.brand) : "", name: "Independent", slug: "independent" },
    category: (product.category ? context.categories.get(String(product.category)) : undefined) ?? { id: product.category ? String(product.category) : "", name: "General", slug: "general" },
    ...(product.subcategory ? { subcategory: context.categories.get(String(product.subcategory)) ?? { id: String(product.subcategory), name: "Other", slug: "other" } } : {}),
    shortDescription: product.shortDescription ?? "",
    images: product.images.flatMap((image: { asset: unknown; alt?: string | null }) => {
      const asset = context.media.get(String(image.asset));
      if (!asset?.url) return [];
      return [{ assetId: asset.id, url: asset.url, alt: image.alt || asset.alt || product.name, ...(asset.width ? { width: asset.width } : {}), ...(asset.height ? { height: asset.height } : {}) }];
    }),
    basePrice: product.basePrice,
    ...(product.salePrice != null ? { salePrice: product.salePrice } : {}),
    availableStock,
    inStock: availableStock > 0,
    rating: rating?.rating ?? 0,
    reviewCount: rating?.reviewCount ?? 0,
    hasVariants: product.hasVariants,
    featured: product.featured,
    bestseller: product.bestseller,
    newArrival: product.newArrival,
    createdAt: product.createdAt instanceof Date ? product.createdAt.toISOString() : String(product.createdAt),
  };
}

export async function listProducts(query: ProductListQuery) {
  const { items, total } = await findPublicProducts(query);
  const context = await findPublicProductContext(items as Array<{ _id: unknown; brand: unknown; category: unknown; subcategory?: unknown; images?: Array<{ asset: unknown }> }>);
  return {
    items: items.map((product) => toPublicProduct(product as unknown as PublicProduct, context)),
    pagination: paginationMeta(total, query.page, query.limit),
  };
}

export async function getProductBySlug(slug: string) {
  const product = await findPublicProductBySlug(slug);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  const [context, reviews] = await Promise.all([
    findPublicProductContext([{ ...product, images: [...(product.images ?? []), ...(product.videos ?? [])] }]),
    findPublicReviews(product._id),
  ]);
  return {
    ...toPublicProduct(product, context),
    fullDescription: product.fullDescription ?? "",
    specifications: product.specifications ?? [],
    features: product.features ?? [],
    warranty: product.warranty ?? null,
    videos: (product.videos ?? []).flatMap(({ asset, alt }) => {
      const media = context.media.get(String(asset));
      return media?.kind === "video" && media.url ? [{ url: media.url, label: alt || media.alt || product.name, type: media.mimeType }] : [];
    }),
    reviews: reviews.map(({ _id, rating, title, body, createdAt }) => ({ id: String(_id), rating, title, body, createdAt })),
  };
}
