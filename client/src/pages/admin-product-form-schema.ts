import { z } from "zod";

const objectId = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, "Enter a valid 24-character ID.");
const money = z.coerce.number().min(0).max(Number.MAX_SAFE_INTEGER / 100);
const optionalMoney = z.union([z.literal(""), money]);
const optionalPositive = z.union([z.literal(""), z.coerce.number().positive()]);
const optionalNonNegative = z.union([z.literal(""), z.coerce.number().min(0)]);

export const adminProductFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens."),
  sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{2,63}$/, "Enter a valid SKU."),
  barcode: z.string().trim().max(80),
  brand: objectId,
  category: objectId,
  subcategory: z.union([z.literal(""), objectId]),
  shortDescription: z.string().trim().max(500),
  fullDescription: z.string().trim().max(20_000),
  specificationsText: z.string(),
  featuresText: z.string(),
  warrantyMonths: z.coerce.number().int().min(0).max(240),
  warrantyTerms: z.string().trim().max(1000),
  images: z.array(z.object({ asset: objectId, alt: z.string().trim().max(180) })),
  basePrice: money,
  salePrice: optionalMoney,
  costPrice: money,
  stock: z.coerce.number().int().min(0),
  weightGrams: optionalPositive,
  status: z.enum(["draft", "active", "disabled", "archived"]),
  featured: z.boolean(),
  bestseller: z.boolean(),
  newArrival: z.boolean(),
  tagsText: z.string(),
  seoTitle: z.string().trim().max(70),
  seoDescription: z.string().trim().max(160),
  variants: z.array(z.object({
    id: z.string().optional(),
    attributesText: z.string().trim().min(1, "Add at least one Name=Value attribute."),
    sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9._-]{2,63}$/),
    barcode: z.string().trim().max(80),
    imageAssetIdsText: z.string(),
    price: money,
    salePrice: optionalMoney,
    costPrice: money,
    stock: z.coerce.number().int().min(0),
    weightGrams: optionalPositive,
    lengthCm: optionalNonNegative,
    widthCm: optionalNonNegative,
    heightCm: optionalNonNegative,
    status: z.enum(["active", "disabled"]),
  })),
}).superRefine((value, context) => {
  if (value.salePrice !== "" && value.salePrice > value.basePrice) context.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed base price." });
  if (value.variants.length > 0 && value.stock !== 0) context.addIssue({ code: "custom", path: ["stock"], message: "Set product stock to 0 when variants are used." });
  value.variants.forEach((variant, index) => {
    if (variant.salePrice !== "" && variant.salePrice > variant.price) context.addIssue({ code: "custom", path: ["variants", index, "salePrice"], message: "Sale price cannot exceed price." });
    const lines = parsePairs(variant.attributesText);
    if (!lines || new Set(lines.map(({ name }) => name.toLowerCase())).size !== lines.length) context.addIssue({ code: "custom", path: ["variants", index, "attributesText"], message: "Use one unique Name=Value attribute per line." });
    const imageIds = splitLines(variant.imageAssetIdsText);
    if (imageIds.some((id) => !/^[0-9a-fA-F]{24}$/.test(id))) context.addIssue({ code: "custom", path: ["variants", index, "imageAssetIdsText"], message: "Every image must be a valid MediaAsset ID." });
  });
  if (value.specificationsText && !parsePairs(value.specificationsText)) context.addIssue({ code: "custom", path: ["specificationsText"], message: "Use Name=Value, one specification per line." });
});

function parsePairs(text: string) {
  if (!text.trim()) return [];
  const pairs = text.split(/\r?\n/).map((line) => {
    const separator = line.indexOf("=");
    if (separator < 1) return null;
    const name = line.slice(0, separator).trim();
    const value = line.slice(separator + 1).trim();
    return name && value ? { name, value } : null;
  });
  return pairs.every(Boolean) ? pairs as Array<{ name: string; value: string }> : null;
}

const splitLines = (text: string) => text.split(/[\r\n,]+/).map((item) => item.trim()).filter(Boolean);

export type AdminProductFormValues = z.input<typeof adminProductFormSchema>;

export function toProductPayload(raw: AdminProductFormValues) {
  const value = adminProductFormSchema.parse(raw);
  const optional = (text: string) => text || undefined;
  const toMinor = (amount: number) => Math.round(amount * 100);
  return {
    name: value.name, slug: value.slug, sku: value.sku, barcode: optional(value.barcode), brand: value.brand, category: value.category,
    subcategory: optional(value.subcategory), shortDescription: optional(value.shortDescription), fullDescription: optional(value.fullDescription),
    specifications: parsePairs(value.specificationsText) ?? [], features: value.featuresText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    warranty: { durationMonths: value.warrantyMonths, terms: optional(value.warrantyTerms) },
    images: value.images.map((image, sortOrder) => ({ asset: image.asset, alt: optional(image.alt), sortOrder })), videos: [],
    basePrice: toMinor(value.basePrice), salePrice: value.salePrice === "" ? undefined : toMinor(value.salePrice), costPrice: toMinor(value.costPrice), stock: value.stock,
    weightGrams: value.weightGrams === "" ? undefined : value.weightGrams,
    status: value.status, featured: value.featured, bestseller: value.bestseller, newArrival: value.newArrival,
    tags: value.tagsText.split(",").map((tag) => tag.trim()).filter(Boolean), seo: { title: optional(value.seoTitle), description: optional(value.seoDescription) },
    variants: value.variants.map((variant) => ({
      id: variant.id, attributes: parsePairs(variant.attributesText) ?? [], sku: variant.sku, barcode: optional(variant.barcode),
      price: toMinor(variant.price), salePrice: variant.salePrice === "" ? undefined : toMinor(variant.salePrice), costPrice: toMinor(variant.costPrice), stock: variant.stock,
      images: splitLines(variant.imageAssetIdsText).map((asset, sortOrder) => ({ asset, sortOrder })),
      weightGrams: variant.weightGrams === "" ? undefined : variant.weightGrams,
      dimensions: [variant.lengthCm, variant.widthCm, variant.heightCm].every((dimension) => dimension === "") ? undefined : {
        lengthCm: variant.lengthCm === "" ? undefined : variant.lengthCm,
        widthCm: variant.widthCm === "" ? undefined : variant.widthCm,
        heightCm: variant.heightCm === "" ? undefined : variant.heightCm,
      },
      status: variant.status,
    })),
  };
}
