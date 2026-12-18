import { model, Schema } from "mongoose";

import { attributeSchema, mediaReferenceSchema, nonNegativeInteger, objectId, optionalText, positiveInteger, requiredText, skuPattern, slugPattern } from "./fields.js";

const categorySchema = new Schema({
  name: requiredText(120),
  slug: { ...requiredText(140), lowercase: true, match: slugPattern },
  parent: objectId("Category", false),
  description: optionalText(1000),
  image: objectId("MediaAsset", false),
  sortOrder: nonNegativeInteger(0),
  status: { type: String, required: true, enum: ["active", "hidden"], default: "active" },
}, { timestamps: true, strict: "throw" });
categorySchema.index({ slug: 1 }, { unique: true });
categorySchema.index({ parent: 1, sortOrder: 1 });
categorySchema.index({ status: 1, parent: 1, sortOrder: 1 });

const brandSchema = new Schema({
  name: requiredText(120),
  slug: { ...requiredText(140), lowercase: true, match: slugPattern },
  description: optionalText(1000),
  logo: objectId("MediaAsset", false),
  status: { type: String, required: true, enum: ["active", "hidden"], default: "active" },
}, { timestamps: true, strict: "throw" });
brandSchema.index({ slug: 1 }, { unique: true });
brandSchema.index({ status: 1, name: 1 });

const seoSchema = new Schema({
  title: optionalText(70),
  description: optionalText(160),
}, { _id: false, strict: "throw" });

const warrantySchema = new Schema({
  durationMonths: nonNegativeInteger(0),
  terms: optionalText(1000),
}, { _id: false, strict: "throw" });

const productSchema = new Schema({
  name: requiredText(200),
  slug: { ...requiredText(220), lowercase: true, match: slugPattern },
  sku: { ...requiredText(64), uppercase: true, match: skuPattern },
  barcode: optionalText(80),
  brand: objectId("Brand", false),
  category: objectId("Category", false),
  subcategory: objectId("Category", false),
  shortDescription: optionalText(500),
  fullDescription: optionalText(20_000),
  specifications: { type: [attributeSchema], default: [] },
  features: { type: [String], default: [] },
  warranty: { type: warrantySchema, default: () => ({}) },
  images: { type: [mediaReferenceSchema], default: [] },
  videos: { type: [mediaReferenceSchema], default: [] },
  basePrice: nonNegativeInteger(),
  salePrice: { ...nonNegativeInteger(), required: false },
  costPrice: nonNegativeInteger(),
  stock: nonNegativeInteger(0),
  reservedStock: nonNegativeInteger(0),
  weightGrams: { ...positiveInteger(), required: false },
  hasVariants: { type: Boolean, default: false },
  status: { type: String, required: true, enum: ["draft", "active", "disabled", "archived"], default: "draft" },
  featured: { type: Boolean, default: false },
  bestseller: { type: Boolean, default: false },
  newArrival: { type: Boolean, default: false },
  salesCount: nonNegativeInteger(0),
  tags: { type: [String], default: [] },
  seo: { type: seoSchema, default: () => ({}) },
  archivedAt: Date,
  deletedAt: Date,
  seedKey: { ...optionalText(160), select: false },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
productSchema.pre("validate", function () {
  if (this.salePrice != null && this.salePrice > this.basePrice) this.invalidate("salePrice", "Sale price cannot exceed base price.");
  if (this.reservedStock > this.stock) this.invalidate("reservedStock", "Reserved stock cannot exceed stock.");
  if (this.hasVariants && (this.stock !== 0 || this.reservedStock !== 0)) this.invalidate("stock", "Products with variants keep stock on their variants only.");
  if (this.subcategory && this.category && this.subcategory.equals(this.category)) this.invalidate("subcategory", "Subcategory must differ from category.");
});
productSchema.index({ slug: 1 }, { unique: true });
productSchema.index({ sku: 1 }, { unique: true });
productSchema.index({ barcode: 1 }, { unique: true, partialFilterExpression: { barcode: { $type: "string" } } });
productSchema.index({ seedKey: 1 }, { unique: true, partialFilterExpression: { seedKey: { $type: "string" } } });
productSchema.index({ category: 1, status: 1, createdAt: -1 });
productSchema.index({ brand: 1, status: 1 });
productSchema.index({ status: 1, basePrice: 1 });
productSchema.index({ subcategory: 1, status: 1, basePrice: 1 });
productSchema.index({ status: 1, salesCount: -1, createdAt: -1 });
productSchema.index({ status: 1, "warranty.durationMonths": 1 });
productSchema.index({ name: "text", sku: "text", shortDescription: "text", tags: "text" }, { weights: { name: 10, sku: 10, tags: 4, shortDescription: 1 } });

const dimensionsSchema = new Schema({
  lengthCm: { type: Number, min: 0 },
  widthCm: { type: Number, min: 0 },
  heightCm: { type: Number, min: 0 },
}, { _id: false, strict: "throw" });

const variantSchema = new Schema({
  product: objectId("Product"),
  attributes: { type: [attributeSchema], required: true, validate: { validator: (value: unknown[]) => value.length > 0, message: "At least one attribute is required." } },
  combinationKey: { type: String, required: true, select: false },
  sku: { ...requiredText(64), uppercase: true, match: skuPattern },
  barcode: optionalText(80),
  price: nonNegativeInteger(),
  salePrice: { ...nonNegativeInteger(), required: false },
  costPrice: nonNegativeInteger(),
  stock: nonNegativeInteger(0),
  reservedStock: nonNegativeInteger(0),
  images: { type: [mediaReferenceSchema], default: [] },
  weightGrams: { ...positiveInteger(), required: false },
  dimensions: dimensionsSchema,
  status: { type: String, required: true, enum: ["active", "disabled"], default: "active" },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
variantSchema.pre("validate", function () {
  const attributes = this.attributes ?? [];
  const normalized: [string, string][] = attributes.map((attribute) => [attribute.name.trim().toLowerCase(), attribute.value.trim().toLowerCase()]);
  if (new Set(normalized.map(([name]) => name)).size !== normalized.length) this.invalidate("attributes", "Attribute names must be unique per variant.");
  this.combinationKey = JSON.stringify(normalized.sort(([a], [b]) => a.localeCompare(b)));
  if (this.salePrice != null && this.salePrice > this.price) this.invalidate("salePrice", "Sale price cannot exceed price.");
  if (this.reservedStock > this.stock) this.invalidate("reservedStock", "Reserved stock cannot exceed stock.");
});
variantSchema.index({ sku: 1 }, { unique: true });
variantSchema.index({ barcode: 1 }, { unique: true, partialFilterExpression: { barcode: { $type: "string" } } });
variantSchema.index({ product: 1, combinationKey: 1 }, { unique: true });
variantSchema.index({ product: 1, status: 1 });
variantSchema.index({ status: 1, "attributes.name": 1, "attributes.value": 1, product: 1 });

// Current balances are held on Product/ProductVariant; movements audit stock and reservations.
const inventoryMovementSchema = new Schema({
  product: objectId("Product"),
  variant: objectId("ProductVariant", false),
  balance: { type: String, required: true, enum: ["stock", "reserved"] },
  delta: { type: Number, required: true, validate: { validator: (value: number) => Number.isSafeInteger(value) && value !== 0, message: "Delta must be a non-zero safe integer." } },
  quantityAfter: nonNegativeInteger(),
  reason: { type: String, required: true, enum: ["receipt", "sale", "return", "reservation", "release", "adjustment"] },
  reference: optionalText(120),
  idempotencyKey: optionalText(160),
  occurredAt: { type: Date, required: true, default: Date.now },
}, { strict: "throw" });
inventoryMovementSchema.pre("validate", function () {
  if (["reservation", "release"].includes(this.reason) && this.balance !== "reserved") this.invalidate("balance", "Reservation movements must affect reserved stock.");
});
inventoryMovementSchema.index({ product: 1, variant: 1, occurredAt: -1 });
inventoryMovementSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });

export const Category = model("Category", categorySchema);
export const Brand = model("Brand", brandSchema);
export const Product = model("Product", productSchema);
export const ProductVariant = model("ProductVariant", variantSchema);
export const InventoryMovement = model("InventoryMovement", inventoryMovementSchema);
