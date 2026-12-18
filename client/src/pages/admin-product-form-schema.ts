import { z } from "zod";

const objectId = z.string().trim().regex(/^[0-9a-fA-F]{24}$/, "Enter a valid 24-character ID.");
const optionalObjectId = z.union([z.literal(""), objectId]);
const money = z.coerce.number().min(0).max(Number.MAX_SAFE_INTEGER / 100);
const optionalMoney = z.union([z.literal(""), money]);
const optionalPositive = z.union([z.literal(""), z.coerce.number().positive()]);
const optionalNonNegative = z.union([z.literal(""), z.coerce.number().min(0)]);

const pairRowSchema = z.object({
  name: z.string().trim().max(80),
  value: z.string().trim().max(160),
});

export const adminProductFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required.").max(200),
  brand: optionalObjectId,
  category: optionalObjectId,
  subcategory: optionalObjectId,
  shortDescription: z.string().trim().max(500),
  fullDescription: z.string().trim().max(20_000),
  specifications: z.array(pairRowSchema),
  featuresText: z.string(),
  warrantyMonths: z.coerce.number().int().min(0).max(240),
  warrantyTerms: z.string().trim().max(1000),
  images: z.array(z.object({ asset: objectId, alt: z.string().trim().max(180) })),
  basePrice: optionalMoney,
  salePrice: optionalMoney,
  costPrice: optionalMoney,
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
    sku: z.string().trim().optional(),
    attributes: z.array(pairRowSchema),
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
  if (value.basePrice !== "" && value.salePrice !== "" && value.salePrice > value.basePrice) {
    context.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price cannot exceed base price." });
  }
  if (value.variants.length > 0 && value.stock !== 0) {
    context.addIssue({ code: "custom", path: ["stock"], message: "Set product stock to 0 when variants are used." });
  }
  value.specifications.forEach((row, index) => {
    const hasName = Boolean(row.name.trim());
    const hasValue = Boolean(row.value.trim());
    if (hasName !== hasValue) {
      context.addIssue({
        code: "custom",
        path: ["specifications", index, hasName ? "value" : "name"],
        message: "Enter both specification name and value.",
      });
    }
  });
  value.variants.forEach((variant, index) => {
    if (variant.salePrice !== "" && variant.salePrice > variant.price) {
      context.addIssue({ code: "custom", path: ["variants", index, "salePrice"], message: "Sale price cannot exceed price." });
    }
    const filled = variant.attributes.filter((row) => row.name.trim() || row.value.trim());
    if (filled.length === 0) {
      context.addIssue({ code: "custom", path: ["variants", index, "attributes"], message: "Add at least one attribute name and value." });
    } else {
      const seen = new Set<string>();
      variant.attributes.forEach((row, rowIndex) => {
        const name = row.name.trim();
        const val = row.value.trim();
        if (!name && !val) return;
        if (!name || !val) {
          context.addIssue({
            code: "custom",
            path: ["variants", index, "attributes", rowIndex, name ? "value" : "name"],
            message: "Enter both attribute name and value.",
          });
          return;
        }
        const key = name.toLowerCase();
        if (seen.has(key)) {
          context.addIssue({
            code: "custom",
            path: ["variants", index, "attributes", rowIndex, "name"],
            message: "Duplicate attribute name.",
          });
        }
        seen.add(key);
      });
    }
    const imageIds = splitLines(variant.imageAssetIdsText);
    if (imageIds.some((id) => !/^[0-9a-fA-F]{24}$/.test(id))) {
      context.addIssue({ code: "custom", path: ["variants", index, "imageAssetIdsText"], message: "Every image must be a valid MediaAsset ID." });
    }
  });
});

const splitLines = (text: string) => text.split(/[\r\n,]+/).map((item) => item.trim()).filter(Boolean);

export type AdminProductFormValues = z.input<typeof adminProductFormSchema>;

export function toProductPayload(raw: AdminProductFormValues) {
  const value = adminProductFormSchema.parse(raw);
  const optional = (text: string) => text || undefined;
  const toMinor = (amount: number) => Math.round(amount * 100);
  const resolvedBasePrice = value.basePrice !== ""
    ? toMinor(value.basePrice)
    : value.salePrice !== ""
      ? toMinor(value.salePrice)
      : value.variants.length
        ? Math.min(...value.variants.map((variant) => toMinor(variant.price)))
        : 0;
  const resolvedSalePrice = value.basePrice !== "" && value.salePrice !== "" ? toMinor(value.salePrice) : undefined;
  return {
    name: value.name,
    brand: value.brand || null,
    category: value.category || null,
    subcategory: value.category && value.subcategory ? value.subcategory : null,
    shortDescription: optional(value.shortDescription),
    fullDescription: optional(value.fullDescription),
    specifications: value.specifications
      .map((row) => ({ name: row.name.trim(), value: row.value.trim() }))
      .filter((row) => row.name && row.value),
    features: value.featuresText.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
    warranty: { durationMonths: value.warrantyMonths, terms: optional(value.warrantyTerms) },
    images: value.images.map((image, sortOrder) => ({ asset: image.asset, alt: optional(image.alt), sortOrder })),
    videos: [],
    basePrice: resolvedBasePrice,
    salePrice: resolvedSalePrice,
    costPrice: value.costPrice === "" ? 0 : toMinor(value.costPrice),
    stock: value.stock,
    weightGrams: value.weightGrams === "" ? undefined : value.weightGrams,
    status: value.status,
    featured: value.featured,
    bestseller: value.bestseller,
    newArrival: value.newArrival,
    tags: value.tagsText.split(",").map((tag) => tag.trim()).filter(Boolean),
    seo: {
      title: optional(value.seoTitle) ?? optional(value.name.trim().slice(0, 70)),
      description: optional(value.seoDescription) ?? optional((value.shortDescription || value.fullDescription).replace(/\s+/g, " ").trim().slice(0, 160)),
    },
    variants: value.variants.map((variant) => ({
      ...(variant.id ? { id: variant.id } : {}),
      ...(variant.sku ? { sku: variant.sku } : {}),
      attributes: variant.attributes
        .map((row) => ({ name: row.name.trim(), value: row.value.trim() }))
        .filter((row) => row.name && row.value),
      price: toMinor(variant.price),
      salePrice: variant.salePrice === "" ? undefined : toMinor(variant.salePrice),
      costPrice: toMinor(variant.costPrice),
      stock: variant.stock,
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
