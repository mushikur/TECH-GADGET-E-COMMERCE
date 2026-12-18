import { internationalPhonePattern } from "@tech-commerce/shared";
import { model, Schema } from "mongoose";

import { nonNegativeInteger, objectId, optionalText, positiveInteger, requiredText } from "./fields.js";

const couponSchema = new Schema({
  code: { ...requiredText(40), uppercase: true, match: /^[A-Z0-9-]+$/ },
  description: optionalText(500),
  discountType: { type: String, required: true, enum: ["percent", "fixed"] },
  value: positiveInteger(),
  maximumDiscount: { ...nonNegativeInteger(), required: false },
  minimumSubtotal: nonNegativeInteger(0),
  usageLimit: { ...positiveInteger(), required: false },
  usageCount: nonNegativeInteger(0),
  startsAt: Date,
  endsAt: Date,
  active: { type: Boolean, default: false },
  eligibleCategories: { type: [{ type: Schema.Types.ObjectId, ref: "Category" }], default: [] },
  eligibleProducts: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
couponSchema.pre("validate", function () {
  if (this.discountType === "percent" && this.value > 100) this.invalidate("value", "Percent discount cannot exceed 100.");
  if (this.startsAt && this.endsAt && this.startsAt >= this.endsAt) this.invalidate("endsAt", "End date must be after start date.");
  if (this.usageLimit != null && this.usageCount > this.usageLimit) this.invalidate("usageCount", "Usage count exceeds limit.");
});
couponSchema.index({ code: 1 }, { unique: true });
couponSchema.index({ active: 1, endsAt: 1 });

const reviewSchema = new Schema({
  product: objectId("Product"),
  customer: objectId("User"),
  order: objectId("Order"),
  rating: { type: Number, required: true, min: 1, max: 5, validate: { validator: Number.isInteger, message: "Rating must be an integer from 1 to 5." } },
  title: optionalText(160),
  body: requiredText(3000),
  images: { type: [{ type: Schema.Types.ObjectId, ref: "MediaAsset" }], default: [], validate: { validator: (value: unknown[]) => value.length <= 5, message: "A review can include up to five images." } },
  status: { type: String, required: true, enum: ["pending", "approved", "rejected"], default: "pending" },
  verifiedPurchase: { type: Boolean, default: false },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
reviewSchema.index({ product: 1, customer: 1 }, { unique: true });
reviewSchema.index({ product: 1, status: 1, createdAt: -1 });

const localizedCopySchema = new Schema({
  eyebrow: optionalText(120),
  title: requiredText(240),
  description: optionalText(3000),
  ctaLabel: optionalText(80),
}, { _id: false, strict: "throw" });
const localizedItemSchema = new Schema({
  key: requiredText(80),
  icon: optionalText(40),
  imageUrl: optionalText(2000),
  ctaHref: optionalText(1000),
  en: { type: localizedCopySchema, required: true },
  bn: { type: localizedCopySchema, required: true },
}, { _id: false, strict: "throw" });
const cmsSelectionSchema = new Schema({
  source: { type: String, enum: ["featured", "new-arrival", "bestseller", "trending", "flash", "accessories", "category", "brand", "manual"] },
  category: objectId("Category", false),
  brand: objectId("Brand", false),
  products: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
}, { _id: false, strict: "throw" });
const cmsBlockSchema = new Schema({
  kind: { type: String, required: true, enum: ["banner", "homepage-section"] },
  sectionKey: optionalText(80),
  sectionType: { type: String, enum: ["hero", "banner", "product-section", "category-section", "brand-section", "promotion", "cta", "testimonials", "trust", "newsletter"] },
  placement: requiredText(80),
  title: optionalText(200),
  subtitle: optionalText(300),
  body: optionalText(3000),
  media: objectId("MediaAsset", false),
  ctaLabel: optionalText(80),
  ctaHref: optionalText(1000),
  translations: {
    en: localizedCopySchema,
    bn: localizedCopySchema,
  },
  items: { type: [localizedItemSchema], default: [], validate: { validator: (value: unknown[]) => value.length <= 12, message: "A homepage section can include up to twelve items." } },
  selection: cmsSelectionSchema,
  enabled: { type: Boolean, default: true },
  sortOrder: nonNegativeInteger(0),
  status: { type: String, required: true, enum: ["draft", "published", "archived"], default: "draft" },
  startsAt: Date,
  endsAt: Date,
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
cmsBlockSchema.pre("validate", function () {
  if (this.startsAt && this.endsAt && this.startsAt >= this.endsAt) this.invalidate("endsAt", "End date must be after start date.");
  const hasCtaLabel = Boolean(this.ctaLabel || this.translations?.en?.ctaLabel || this.translations?.bn?.ctaLabel);
  if (hasCtaLabel !== Boolean(this.ctaHref)) this.invalidate("ctaHref", "CTA label and URL must be supplied together.");
  if (this.sectionKey && (!this.sectionType || !this.translations?.en || !this.translations?.bn)) this.invalidate("translations", "Managed sections require a type plus English and Bangla content.");
});
cmsBlockSchema.index({ kind: 1, status: 1, placement: 1, sortOrder: 1 });
cmsBlockSchema.index({ sectionKey: 1 }, { unique: true, partialFilterExpression: { sectionKey: { $type: "string" } } });

const hexColor = { type: String, match: /^#[0-9a-fA-F]{6}$/ };
const paletteSchema = new Schema({
  primary: hexColor, primaryForeground: hexColor, secondary: hexColor, secondaryForeground: hexColor,
  accent: hexColor, background: hexColor, surface: hexColor, surfaceRaised: hexColor, text: hexColor,
  mutedText: hexColor, border: hexColor, success: hexColor, warning: hexColor, error: hexColor,
}, { _id: false, strict: "throw" });
const themeSchema = new Schema({
  mode: { type: String, enum: ["light", "dark", "system"], default: "system" },
  buttonStyle: { type: String, enum: ["soft", "rounded", "pill"], default: "rounded" },
  radiusPx: { type: Number, min: 0, max: 32, default: 16 },
  fontKey: { type: String, enum: ["inter", "system", "bangla-friendly"], default: "inter" },
  light: paletteSchema,
  dark: paletteSchema,
}, { _id: false, strict: "throw" });
const paymentMethodConfigurationSchema = new Schema({
  code: { type: String, required: true, enum: ["cash-on-delivery", "bkash", "nagad", "sslcommerz", "other-gateway"] },
  label: requiredText(80),
  kind: { type: String, required: true, enum: ["cash-on-delivery", "manual-wallet", "gateway"] },
  active: { type: Boolean, default: false },
  feeType: { type: String, required: true, enum: ["fixed", "percent"], default: "fixed" },
  feeValue: nonNegativeInteger(0),
  maximumCharge: { ...nonNegativeInteger(), required: false },
  instructions: optionalText(500),
  mode: { type: String, required: true, enum: ["demo", "live", "not-applicable"], default: "not-applicable" },
  minimumAmount: nonNegativeInteger(0),
  maximumAmount: { ...nonNegativeInteger(), required: false },
}, { _id: false, strict: "throw" });
paymentMethodConfigurationSchema.pre("validate", function () {
  if (this.code === "cash-on-delivery" && this.mode !== "not-applicable") this.invalidate("mode", "Cash on delivery cannot have a gateway mode.");
  if (this.code !== "cash-on-delivery" && this.mode === "not-applicable") this.invalidate("mode", "Online payment methods need demo or live mode.");
  if (this.maximumAmount != null && this.maximumAmount < this.minimumAmount) this.invalidate("maximumAmount", "Maximum amount must be at least the minimum amount.");
});
const checkoutConfigurationSchema = new Schema({
  guestCheckoutEnabled: { type: Boolean, default: true },
  paymentMethods: {
    type: [paymentMethodConfigurationSchema],
    default: () => [
      { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0, mode: "not-applicable", minimumAmount: 0 },
      { code: "bkash", label: "bKash", kind: "manual-wallet", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
      { code: "nagad", label: "Nagad", kind: "manual-wallet", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
      { code: "sslcommerz", label: "Card / SSLCommerz", kind: "gateway", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
    ],
    validate: {
      validator: (methods: Array<{ code: string }>) => new Set(methods.map((method) => method.code)).size === methods.length,
      message: "Payment method codes must be unique.",
    },
  },
}, { _id: false, strict: "throw" });
const storeSocialLinksSchema = new Schema({
  facebook: optionalText(500),
  instagram: optionalText(500),
  youtube: optionalText(500),
  tiktok: optionalText(500),
}, { _id: false, strict: "throw" });

const storeFooterSchema = new Schema({
  email: optionalText(254),
  address: optionalText(400),
  details: optionalText(1000),
  socialLinks: storeSocialLinksSchema,
}, { _id: false, strict: "throw" });

const siteSettingsSchema = new Schema({
  key: { type: String, required: true, enum: ["main"], default: "main" },
  siteName: requiredText(120),
  logo: objectId("MediaAsset", false),
  logoDisplay: { type: String, enum: ["text", "image-and-text", "image-only"] },
  favicon: objectId("MediaAsset", false),
  supportEmail: optionalText(254),
  contactPhone: { ...optionalText(16), match: internationalPhonePattern },
  whatsappPhone: { ...optionalText(16), match: internationalPhonePattern },
  footer: storeFooterSchema,
  defaultLocale: { type: String, enum: ["en", "bn"], default: "bn" },
  showLanguageToggle: { type: Boolean, default: true },
  currency: { type: String, enum: ["BDT"], default: "BDT" },
  theme: { type: themeSchema, default: () => ({}) },
  checkout: { type: checkoutConfigurationSchema, default: () => ({}) },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
siteSettingsSchema.index({ key: 1 }, { unique: true });

const mediaVariantSchema = new Schema({
  key: requiredText(80),
  format: { type: String, required: true, enum: ["webp", "avif"] },
  width: positiveInteger(),
  height: positiveInteger(),
  sizeBytes: nonNegativeInteger(),
  storageKey: requiredText(500),
  publicUrl: { type: String, required: true, trim: true, maxlength: 2000, match: /^https?:\/\//i },
}, { _id: false, strict: "throw" });
const previousMediaVersionSchema = new Schema({
  storageProvider: requiredText(80),
  storageKey: requiredText(500),
  publicUrl: { type: String, trim: true, maxlength: 2000, match: /^https?:\/\//i },
  variants: { type: [mediaVariantSchema], default: [] },
  replacedAt: { type: Date, required: true },
}, { _id: false, strict: "throw" });
const mediaAssetSchema = new Schema({
  kind: { type: String, required: true, enum: ["image", "video", "document"] },
  purpose: { type: String, required: true, enum: ["product", "product-gallery", "brand-logo", "category", "hero", "banner", "promotion", "homepage", "favicon", "general"], default: "general" },
  originalName: optionalText(255),
  storageProvider: requiredText(80),
  storageKey: requiredText(500),
  publicUrl: { type: String, trim: true, maxlength: 2000, validate: { validator: (value?: string) => !value || /^(\/images\/|https?:\/\/)/i.test(value), message: "Public URL must be HTTP(S) or a bundled /images/ path." } },
  mimeType: requiredText(120),
  sizeBytes: nonNegativeInteger(),
  width: { ...positiveInteger(), required: false },
  height: { ...positiveInteger(), required: false },
  checksumSha256: { type: String, lowercase: true, match: /^[0-9a-f]{64}$/ },
  variants: { type: [mediaVariantSchema], default: [] },
  previousVersions: { type: [previousMediaVersionSchema], default: [] },
  version: { ...positiveInteger(), default: 1 },
  alt: optionalText(180),
  status: { type: String, required: true, enum: ["uploading", "processing", "ready", "failed", "archived"], default: "uploading" },
  failureReason: optionalText(500),
  uploadedBy: objectId("User", false),
}, { timestamps: true, strict: "throw" });
mediaAssetSchema.index({ storageProvider: 1, storageKey: 1 }, { unique: true });
mediaAssetSchema.index({ status: 1, purpose: 1, createdAt: -1 });
mediaAssetSchema.index({ checksumSha256: 1 }, { sparse: true });

const notificationSchema = new Schema({
  recipient: objectId("User"),
  channel: { type: String, required: true, enum: ["in-app", "email", "sms"] },
  type: requiredText(80),
  subject: optionalText(200),
  body: requiredText(5000),
  status: { type: String, required: true, enum: ["queued", "sent", "failed", "read"], default: "queued" },
  sentAt: Date,
  readAt: Date,
}, { timestamps: true, strict: "throw" });
notificationSchema.index({ recipient: 1, createdAt: -1 });

const analyticsEventSchema = new Schema({
  type: { type: String, required: true, enum: ["page-view", "product-view", "search", "add-to-cart", "purchase"] },
  sessionId: optionalText(120),
  actor: objectId("User", false),
  product: objectId("Product", false),
  order: objectId("Order", false),
  source: optionalText(120),
  value: { ...nonNegativeInteger(), required: false },
  occurredAt: { type: Date, required: true, default: Date.now },
}, { strict: "throw" });
analyticsEventSchema.index({ type: 1, occurredAt: -1 });

export const Coupon = model("Coupon", couponSchema);
export const Review = model("Review", reviewSchema);
export const CmsBlock = model("CmsBlock", cmsBlockSchema);
export const SiteSettings = model("SiteSettings", siteSettingsSchema);
export const MediaAsset = model("MediaAsset", mediaAssetSchema);
export const Notification = model("Notification", notificationSchema);
export const AnalyticsEvent = model("AnalyticsEvent", analyticsEventSchema);
