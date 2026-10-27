import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const minorUnits = z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

export const productListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  q: z.string().trim().min(2).max(80).optional(),
  category: objectId.optional(),
  subcategory: objectId.optional(),
  brand: objectId.optional(),
  featured: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
  minBasePrice: minorUnits.optional(),
  maxBasePrice: minorUnits.optional(),
  minPrice: minorUnits.optional(),
  maxPrice: minorUnits.optional(),
  minRating: z.coerce.number().min(1).max(5).optional(),
  availability: z.enum(["in_stock", "out_of_stock"]).optional(),
  color: z.string().trim().min(1).max(80).optional(),
  storage: z.string().trim().min(1).max(80).optional(),
  ram: z.string().trim().min(1).max(80).optional(),
  capacity: z.string().trim().min(1).max(80).optional(),
  minWarrantyMonths: z.coerce.number().int().min(0).max(240).optional(),
  minDiscountPercent: z.coerce.number().min(0).max(100).optional(),
  sort: z.enum(["newest", "oldest", "price_asc", "price_desc", "rating_desc", "best_selling", "relevance", "base_price_asc", "base_price_desc", "name_asc"]).default("relevance"),
}).strict().refine((query) => query.minBasePrice === undefined || query.maxBasePrice === undefined || query.minBasePrice <= query.maxBasePrice, {
  path: ["maxBasePrice"], message: "Maximum price must be at least the minimum price.",
}).refine((query) => query.minPrice === undefined || query.maxPrice === undefined || query.minPrice <= query.maxPrice, {
  path: ["maxPrice"], message: "Maximum price must be at least the minimum price.",
});

export const productSlugParamsSchema = z.object({
  slug: z.string().min(1).max(220).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
}).strict();

export type ProductListQuery = z.infer<typeof productListQuerySchema>;
export type ProductSlugParams = z.infer<typeof productSlugParamsSchema>;
