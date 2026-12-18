import { randomBytes, randomInt } from "node:crypto";

import { isValidObjectId } from "mongoose";

import { InventoryMovement, Product, ProductVariant } from "../models/catalog.js";
import {
  createInventoryMovement,
  findAdminProductById,
  findAdminProducts,
  findVariantsForProduct,
  referencesExist,
} from "../repositories/admin-product.repository.js";
import { AppError } from "../utils/app-error.js";
import { paginationMeta } from "../utils/pagination.js";
import type {
  AdminProductListQuery,
  CreateAdminProductInput,
  InventoryUpdateInput,
  UpdateAdminProductInput,
} from "../validators/admin-product.validator.js";

type ProductInput = CreateAdminProductInput | UpdateAdminProductInput;
type VariantInput = CreateAdminProductInput["variants"][number];

function serializeDocument(document: { toObject(): unknown }) {
  const data = document.toObject() as Record<string, unknown>;
  data.id = String(data._id);
  delete data._id;
  delete data.__v;
  delete data.seedKey;
  return data;
}

function duplicateError(error: unknown): AppError | undefined {
  if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
    const keyPattern = "keyPattern" in error && typeof error.keyPattern === "object" && error.keyPattern !== null
      ? Object.keys(error.keyPattern)[0]
      : "field";
    return new AppError(409, "PRODUCT_CONFLICT", `A product or variant already uses this ${keyPattern}.`);
  }
  return undefined;
}

function slugBaseFromName(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 180);
  return base || "product";
}

function skuBaseFromName(name: string) {
  const base = name.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 44);
  if (base.length >= 3) return base;
  return `PRD-${base || "ITEM"}`.replace(/-+$/, "");
}

function randomSuffix() {
  return String(randomInt(1000, 10000));
}

async function resolveUniqueSlug(name: string, requested?: string, excludeId?: string) {
  const base = (requested || slugBaseFromName(name)).slice(0, 200);
  let candidate = base;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const exists = await Product.exists({ slug: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
    if (!exists) return candidate;
    candidate = `${base.slice(0, 200)}-${randomSuffix()}`;
  }
  return `${base.slice(0, 190)}-${randomBytes(4).toString("hex")}`;
}

async function resolveUniqueSku(name: string, requested?: string, excludeId?: string) {
  const base = (requested || skuBaseFromName(name)).slice(0, 56);
  let candidate = base;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const exists = await Product.exists({ sku: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
    if (!exists) return candidate;
    candidate = `${base.slice(0, 56)}-${randomSuffix()}`;
  }
  return `${base.slice(0, 52)}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

async function resolveUniqueVariantSku(
  productSku: string,
  attributes: Array<{ name: string; value: string }>,
  requested: string | undefined,
  usedSkus: Set<string>,
  excludeId?: string,
) {
  const attrPart = attributes
    .map(({ value }) => value.toUpperCase().replace(/[^A-Z0-9]+/g, "").slice(0, 8))
    .filter(Boolean)
    .join("-")
    .slice(0, 20);
  const base = (requested || `${productSku.slice(0, 34)}${attrPart ? `-${attrPart}` : "-VAR"}`).slice(0, 56);
  let candidate = base;
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const exists = usedSkus.has(candidate) || Boolean(await ProductVariant.exists({ sku: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) }));
    if (!exists) {
      usedSkus.add(candidate);
      return candidate;
    }
    candidate = `${base.slice(0, 56)}-${randomSuffix()}`;
  }
  const fallback = `${base.slice(0, 52)}-${randomBytes(3).toString("hex").toUpperCase()}`;
  usedSkus.add(fallback);
  return fallback;
}

async function validateReferences(input: ProductInput, current?: Awaited<ReturnType<typeof findAdminProductById>>) {
  const brand = input.brand === null ? undefined : (input.brand ?? (current?.brand ? String(current.brand) : undefined));
  const category = input.category === null ? undefined : (input.category ?? (current?.category ? String(current.category) : undefined));
  const subcategory = input.subcategory === null ? undefined : (input.subcategory ?? (current?.subcategory ? String(current.subcategory) : undefined));

  const mediaReferences = [
    ...(input.images ?? []).map(({ asset }) => ({ asset, kind: "image" })),
    ...(input.videos ?? []).map(({ asset }) => ({ asset, kind: "video" })),
    ...((input.variants ?? []).flatMap((variant) => variant.images.map(({ asset }) => ({ asset, kind: "image" })))),
  ];
  const result = await referencesExist({
    ...(brand ? { brand } : {}),
    ...(category ? { category } : {}),
    ...(subcategory ? { subcategory } : {}),
    mediaIds: [...new Set(mediaReferences.map(({ asset }) => asset))],
  });
  if (brand && !result.brand) throw new AppError(422, "INVALID_PRODUCT_REFERENCE", "Brand does not exist.", [{ field: "brand", message: "Brand does not exist." }]);
  if (category) {
    const categoryRecord = result.categories.get(category);
    if (!categoryRecord) throw new AppError(422, "INVALID_PRODUCT_REFERENCE", "Category does not exist.", [{ field: "category", message: "Category does not exist." }]);
    if (categoryRecord.parent) throw new AppError(422, "INVALID_PRODUCT_REFERENCE", "The main category cannot be a subcategory.", [{ field: "category", message: "Choose a main category." }]);
  }
  if (subcategory) {
    const subcategoryRecord = result.categories.get(subcategory);
    if (!subcategoryRecord) throw new AppError(422, "INVALID_PRODUCT_REFERENCE", "Subcategory does not exist.", [{ field: "subcategory", message: "Subcategory does not exist." }]);
    if (!category || subcategoryRecord.parent !== category) throw new AppError(422, "INVALID_PRODUCT_REFERENCE", "Subcategory does not belong to the selected category.", [{ field: "subcategory", message: "Choose a subcategory from the selected category." }]);
  }
  const mediaKinds = new Map(result.media.map(({ _id, kind }) => [String(_id), kind]));
  for (const reference of mediaReferences) {
    if (mediaKinds.get(reference.asset) !== reference.kind) {
      throw new AppError(422, "INVALID_MEDIA_REFERENCE", "Media must exist, be ready, and match its expected type.", [{ field: "images", message: `Invalid ${reference.kind} asset ${reference.asset}.` }]);
    }
  }
}

async function syncVariants(productId: string, productSku: string, variants: VariantInput[]) {
  const existing = await findVariantsForProduct(productId);
  const byId = new Map(existing.map((variant) => [String(variant._id), variant]));
  const retained = new Set<string>();
  const usedSkus = new Set<string>();

  for (const input of variants) {
    if (input.id) {
      const variant = byId.get(input.id);
      if (!variant) throw new AppError(422, "INVALID_VARIANT", "A variant does not belong to this product.", [{ field: "variants", message: `Unknown variant ${input.id}.` }]);
      retained.add(input.id);
      const sku = await resolveUniqueVariantSku(productSku, input.attributes, input.sku ?? variant.sku, usedSkus, input.id);
      const fields = { ...input, sku } as Record<string, unknown>;
      delete fields.id;
      const previousStock = variant.stock;
      Object.assign(variant, fields, { product: productId });
      await variant.save();
      if (variant.stock !== previousStock) {
        try {
          await createInventoryMovement({ product: variant.product, variant: variant._id, delta: variant.stock - previousStock, quantityAfter: variant.stock, reason: "adjustment", reference: "admin-product-form" });
        } catch (error) {
          variant.stock = previousStock;
          await variant.save();
          throw error;
        }
      }
    } else {
      const sku = await resolveUniqueVariantSku(productSku, input.attributes, input.sku, usedSkus);
      await new ProductVariant({ ...input, sku, product: productId } as Record<string, unknown>).save();
    }
  }

  const omitted = existing.filter((variant) => !retained.has(String(variant._id)) && variant.status !== "disabled");
  await Promise.all(omitted.map(async (variant) => { variant.status = "disabled"; await variant.save(); }));
}

export async function listAdminProducts(query: AdminProductListQuery) {
  const { items, total } = await findAdminProducts(query);
  return {
    items: items.map((item) => ({ ...item, id: String(item._id), _id: undefined, seedKey: undefined })),
    pagination: paginationMeta(total, query.page, query.limit),
  };
}

export async function getAdminProduct(id: string) {
  const product = await findAdminProductById(id);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  const variants = await findVariantsForProduct(id);
  return { ...serializeDocument(product), variants: variants.map(serializeDocument) };
}

export async function createAdminProduct(input: CreateAdminProductInput) {
  await validateReferences(input);
  const { variants, ...rawFields } = input;
  const slug = await resolveUniqueSlug(rawFields.name, rawFields.slug);
  const sku = await resolveUniqueSku(rawFields.name, rawFields.sku);
  const fields = {
    ...rawFields,
    slug,
    sku,
    ...(rawFields.brand === null ? { brand: undefined } : {}),
    ...(rawFields.category === null ? { category: undefined } : {}),
    ...(rawFields.subcategory === null ? { subcategory: undefined } : {}),
  };
  const product = new Product({ ...fields, hasVariants: variants.length > 0, stock: variants.length ? 0 : fields.stock });
  const usedVariantSkus = new Set<string>();
  const variantDocuments = [];
  for (const variant of variants) {
    const variantSku = await resolveUniqueVariantSku(sku, variant.attributes, variant.sku, usedVariantSkus);
    variantDocuments.push(new ProductVariant({ ...variant, sku: variantSku, product: product._id }));
  }
  await Promise.all([product.validate(), ...variantDocuments.map((variant) => variant.validate())]);
  try {
    await product.save();
    if (variantDocuments.length) await ProductVariant.insertMany(variantDocuments);
    if (!variantDocuments.length && product.stock > 0) await createInventoryMovement({ product: product._id, delta: product.stock, quantityAfter: product.stock, reason: "receipt", reference: "initial-product-balance" });
    for (const variant of variantDocuments) {
      if (variant.stock > 0) await createInventoryMovement({ product: product._id, variant: variant._id, delta: variant.stock, quantityAfter: variant.stock, reason: "receipt", reference: "initial-variant-balance" });
    }
  } catch (error) {
    if (!product.isNew) {
      await InventoryMovement.deleteMany({ product: product._id });
      await ProductVariant.deleteMany({ product: product._id });
      await Product.deleteOne({ _id: product._id });
    }
    throw duplicateError(error) ?? error;
  }
  return getAdminProduct(String(product._id));
}

export async function updateAdminProduct(id: string, input: UpdateAdminProductInput) {
  const product = await findAdminProductById(id);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  if (product.deletedAt) throw new AppError(409, "PRODUCT_DELETED", "Restore this product before editing it.");
  await validateReferences(input, product);
  const { variants, brand, category, subcategory, ...rest } = input;
  const fields: Record<string, unknown> = { ...rest };
  if (rest.slug) fields.slug = await resolveUniqueSlug(rest.name ?? product.name, rest.slug, id);
  if (rest.sku) fields.sku = await resolveUniqueSku(rest.name ?? product.name, rest.sku, id);
  const previousStock = product.stock;
  Object.assign(product, fields);
  if (brand !== undefined) product.set("brand", brand ?? undefined);
  if (category !== undefined) product.set("category", category ?? undefined);
  if (subcategory !== undefined) product.set("subcategory", subcategory ?? undefined);
  if (variants) {
    product.hasVariants = variants.length > 0;
    if (variants.length) product.stock = 0;
  }
  try {
    await product.save();
    if (product.stock !== previousStock) {
      try {
        await createInventoryMovement({ product: product._id, delta: product.stock - previousStock, quantityAfter: product.stock, reason: "adjustment", reference: "admin-product-form" });
      } catch (error) {
        product.stock = previousStock;
        await product.save();
        throw error;
      }
    }
    if (variants) await syncVariants(id, product.sku, variants);
  } catch (error) {
    throw duplicateError(error) ?? error;
  }
  return getAdminProduct(id);
}

export async function archiveAdminProduct(id: string) {
  const product = await findAdminProductById(id);
  if (!product || product.deletedAt) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  product.status = "archived";
  product.archivedAt = new Date();
  await product.save();
  return getAdminProduct(id);
}

export async function restoreAdminProduct(id: string) {
  const product = await findAdminProductById(id);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  product.deletedAt = null;
  product.archivedAt = null;
  product.status = "draft";
  await product.save();
  return getAdminProduct(id);
}

export async function setAdminProductEnabled(id: string, enabled: boolean) {
  const product = await findAdminProductById(id);
  if (!product || product.deletedAt) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  product.status = enabled ? "active" : "disabled";
  if (enabled) product.archivedAt = null;
  await product.save();
  return getAdminProduct(id);
}

export async function softDeleteAdminProduct(id: string) {
  const product = await findAdminProductById(id);
  if (!product) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  if (!product.deletedAt) {
    const now = new Date();
    product.deletedAt = now;
    product.archivedAt = now;
    product.status = "archived";
    await product.save();
  }
  return { id, deletedAt: product.deletedAt?.toISOString() };
}

export async function duplicateAdminProduct(id: string) {
  const source = await findAdminProductById(id);
  if (!source) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  const suffix = randomBytes(4).toString("hex");
  const sourceObject = source.toObject() as Record<string, unknown>;
  for (const field of ["_id", "__v", "createdAt", "updatedAt", "archivedAt", "deletedAt", "seedKey"]) delete sourceObject[field];
  const copy = new Product({
    ...sourceObject,
    name: `${source.name} Copy`,
    slug: `${source.slug}-copy-${suffix}`,
    sku: `${source.sku.slice(0, 50)}-COPY-${suffix}`,
    barcode: null,
    stock: 0,
    reservedStock: 0,
    status: "draft",
  } as Record<string, unknown>);
  await copy.save();
  const variants = await findVariantsForProduct(id);
  try {
    if (variants.length) {
      await ProductVariant.insertMany(variants.map((variant, index) => {
        const data = variant.toObject() as Record<string, unknown>;
        for (const field of ["_id", "__v", "createdAt", "updatedAt", "product", "barcode"]) delete data[field];
        return { ...data, product: copy._id, sku: `${copy.sku.slice(0, 48)}-V${index + 1}`, stock: 0, reservedStock: 0 };
      }));
    }
  } catch (error) {
    await ProductVariant.deleteMany({ product: copy._id });
    await Product.deleteOne({ _id: copy._id });
    throw duplicateError(error) ?? error;
  }
  return getAdminProduct(String(copy._id));
}

export async function updateAdminInventory(productId: string, input: InventoryUpdateInput) {
  const product = await findAdminProductById(productId);
  if (!product || product.deletedAt) throw new AppError(404, "PRODUCT_NOT_FOUND", "Product was not found.");
  if (Boolean(input.variantId) !== product.hasVariants) {
    throw new AppError(422, "INVALID_INVENTORY_TARGET", product.hasVariants ? "A variant is required for this product." : "This product does not use variant inventory.");
  }
  const target = input.variantId ? await ProductVariant.findOne({ _id: input.variantId, product: productId }) : product;
  if (!target) throw new AppError(404, "VARIANT_NOT_FOUND", "Variant was not found.");
  if (input.stock < target.reservedStock) throw new AppError(422, "INVALID_STOCK", "Stock cannot be lower than reserved stock.");
  const previous = target.stock;
  const delta = input.stock - previous;
  if (delta === 0) return getAdminProduct(productId);
  target.stock = input.stock;
  await target.save();
  try {
    await createInventoryMovement({
      product: product._id,
      ...(input.variantId && isValidObjectId(input.variantId) ? { variant: target._id } : {}),
      delta,
      quantityAfter: input.stock,
      reason: input.reason,
      ...(input.reference ? { reference: input.reference } : {}),
      ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    });
  } catch (error) {
    target.stock = previous;
    await target.save();
    throw duplicateError(error) ?? error;
  }
  return getAdminProduct(productId);
}
