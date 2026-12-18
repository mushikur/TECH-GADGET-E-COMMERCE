import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const minorUnits = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const optionalTrimmed = (maximum: number) => z.string().trim().max(maximum).optional();

const attributeSchema = z.object({
  name: z.string().trim().min(1).max(80),
  value: z.string().trim().min(1).max(160),
}).strict();

const mediaReferenceSchema = z.object({
  asset: objectId,
  alt: optionalTrimmed(180),
  sortOrder: z.number().int().min(0).default(0),
}).strict();

const variantSchema = z.object({
  id: objectId.optional(),
  attributes: z.array(attributeSchema).min(1).max(12),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{2,63}$/).optional(),
  barcode: optionalTrimmed(80),
  price: minorUnits,
  salePrice: minorUnits.optional(),
  costPrice: minorUnits,
  stock: minorUnits,
  images: z.array(mediaReferenceSchema).max(20).default([]),
  weightGrams: z.number().int().positive().optional(),
  dimensions: z.object({
    lengthCm: z.number().min(0).optional(),
    widthCm: z.number().min(0).optional(),
    heightCm: z.number().min(0).optional(),
  }).strict().optional(),
  status: z.enum(["active", "disabled"]).default("active"),
}).strict().superRefine((variant, context) => {
  if (variant.salePrice !== undefined && variant.salePrice > variant.price) {
    context.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed price." });
  }
  const names = variant.attributes.map(({ name }) => name.toLowerCase());
  if (new Set(names).size !== names.length) {
    context.addIssue({ code: "custom", path: ["attributes"], message: "Attribute names must be unique per variant." });
  }
});

const productFields = z.object({
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(220).optional(),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{2,63}$/).optional(),
  barcode: optionalTrimmed(80),
  brand: objectId.nullable().optional(),
  category: objectId.nullable().optional(),
  subcategory: objectId.nullable().optional(),
  shortDescription: optionalTrimmed(500),
  fullDescription: optionalTrimmed(20_000),
  specifications: z.array(attributeSchema).max(100).default([]),
  features: z.array(z.string().trim().min(1).max(300)).max(100).default([]),
  warranty: z.object({
    durationMonths: z.number().int().min(0).max(240).default(0),
    terms: optionalTrimmed(1000),
  }).strict().default({ durationMonths: 0 }),
  images: z.array(mediaReferenceSchema).max(20).default([]),
  videos: z.array(mediaReferenceSchema).max(10).default([]),
  basePrice: minorUnits.default(0),
  salePrice: minorUnits.optional(),
  costPrice: minorUnits.default(0),
  stock: minorUnits.default(0),
  weightGrams: z.number().int().positive().optional(),
  status: z.enum(["draft", "active", "disabled", "archived"]).default("draft"),
  featured: z.boolean().default(false),
  bestseller: z.boolean().default(false),
  newArrival: z.boolean().default(false),
  tags: z.array(z.string().trim().min(1).max(80)).max(50).default([]),
  seo: z.object({ title: optionalTrimmed(70), description: optionalTrimmed(160) }).strict().default({}),
  variants: z.array(variantSchema).max(200).default([]),
}).strict();

function validateProduct(input: z.infer<typeof productFields>, context: z.RefinementCtx) {
  if (input.salePrice !== undefined && input.salePrice > input.basePrice) {
    context.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed base price." });
  }
  if (input.subcategory && input.category && input.subcategory === input.category) {
    context.addIssue({ code: "custom", path: ["subcategory"], message: "Subcategory must differ from category." });
  }
  if (input.variants.length > 0 && input.stock !== 0) {
    context.addIssue({ code: "custom", path: ["stock"], message: "Products with variants keep stock on their variants." });
  }
  const variantSkus = input.variants.map(({ sku }) => sku).filter((sku): sku is string => Boolean(sku));
  if (new Set(variantSkus).size !== variantSkus.length) {
    context.addIssue({ code: "custom", path: ["variants"], message: "Variant SKUs must be unique." });
  }
}

export const createAdminProductSchema = productFields.superRefine(validateProduct);
export const updateAdminProductSchema = productFields.partial().superRefine((input, context) => {
  if (input.salePrice !== undefined && input.basePrice !== undefined && input.salePrice > input.basePrice) {
    context.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed base price." });
  }
  if (input.subcategory && input.category && input.subcategory === input.category) {
    context.addIssue({ code: "custom", path: ["subcategory"], message: "Subcategory must differ from category." });
  }
  if (input.variants && input.stock !== undefined && input.variants.length > 0 && input.stock !== 0) {
    context.addIssue({ code: "custom", path: ["stock"], message: "Products with variants keep stock on their variants." });
  }
});

export const adminProductIdParamsSchema = z.object({ id: objectId }).strict();
export const adminProductListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["draft", "active", "disabled", "archived"]).optional(),
  deleted: z.enum(["true", "false", "all"]).default("false"),
  sort: z.enum(["newest", "oldest", "price_asc", "price_desc", "name_asc"]).default("newest"),
}).strict();
export const inventoryUpdateSchema = z.object({
  variantId: objectId.optional(),
  stock: minorUnits,
  reason: z.enum(["receipt", "sale", "return", "adjustment"]),
  reference: optionalTrimmed(120),
  idempotencyKey: optionalTrimmed(160),
}).strict();

export type CreateAdminProductInput = z.infer<typeof createAdminProductSchema>;
export type UpdateAdminProductInput = z.infer<typeof updateAdminProductSchema>;
export type AdminProductListQuery = z.infer<typeof adminProductListQuerySchema>;
export type InventoryUpdateInput = z.infer<typeof inventoryUpdateSchema>;
