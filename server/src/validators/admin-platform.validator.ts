import { internationalPhonePattern, isStoreSocialUrl, normalizePublicPhone, storeSocialPlatforms, type StoreSocialPlatform } from "@tech-commerce/shared";
import { z } from "zod";

import { mediaPurposes } from "../media/media-types.js";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(120).optional(),
  status: z.string().trim().max(40).optional(),
}).strict();

export const adminListQuerySchema = pageQuery;
export const orderListQuerySchema = pageQuery.extend({
  paymentStatus: z.enum(["unpaid", "pending", "paid", "failed", "cancelled", "refunded"]).optional(),
  shipmentStatus: z.enum(["unassigned", "pending", "shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "failed", "returned", "cancelled"]).optional(),
  sort: z.enum(["newest", "oldest", "total-high", "total-low"]).default("newest"),
}).strict();
export const mediaListQuerySchema = pageQuery.extend({ purpose: z.enum(mediaPurposes).optional(), kind: z.enum(["image", "video", "document"]).optional() }).strict();
export const searchQuerySchema = z.object({ q: z.string().trim().min(2).max(120) }).strict();
export const analyticsQuerySchema = z.object({ days: z.coerce.number().int().refine((value) => [3, 7, 30].includes(value), "Days must be 3, 7, or 30.").default(7) }).strict();
export const adminIdParamsSchema = z.object({ id: objectId }).strict();
export const orderParamsSchema = z.object({ orderNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/) }).strict();
export const orderUpdateSchema = z.object({
  status: z.enum(["pending", "confirmed", "processing", "ready-to-ship", "shipment-created", "picked-up", "in-transit", "delivered", "returned", "shipped", "refunded"]),
  note: z.string().trim().min(2).max(500).optional(),
}).strict();
export const orderCancelSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();
export const customerUpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  status: z.enum(["active", "disabled"]).optional(),
  notes: z.string().trim().max(1000).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

const couponFields = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,40}$/),
  description: z.string().trim().max(500).optional(),
  discountType: z.enum(["percent", "fixed"]),
  value: z.number().int().positive(),
  maximumDiscount: z.number().int().min(0).optional(),
  minimumSubtotal: z.number().int().min(0).default(0),
  usageLimit: z.number().int().positive().optional(),
  startsAt: z.coerce.date().optional(),
  endsAt: z.coerce.date().optional(),
  active: z.boolean().default(false),
}).strict();
const validateCoupon = (value: z.infer<typeof couponFields>, context: z.RefinementCtx) => {
  if (value.discountType === "percent" && value.value > 100) context.addIssue({ code: "custom", path: ["value"], message: "Percent discount cannot exceed 100." });
  if (value.startsAt && value.endsAt && value.startsAt >= value.endsAt) context.addIssue({ code: "custom", path: ["endsAt"], message: "End date must be after start date." });
};
export const couponInputSchema = couponFields.superRefine(validateCoupon);
export const couponUpdateSchema = couponFields.partial().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export const reviewUpdateSchema = z.object({ status: z.enum(["pending", "approved", "rejected"]) }).strict();
const localizedCopy = z.object({
  eyebrow: z.string().trim().max(120).optional(),
  title: z.string().trim().min(1).max(240),
  description: z.string().trim().max(3000).optional(),
  ctaLabel: z.string().trim().max(80).optional(),
}).strict();
const safeImageUrl = z.string().trim().max(2000).refine((value) => value.startsWith("/") || /^https?:\/\//i.test(value), "Image URL must be an internal path or HTTP(S) URL.");
const safeHref = z.string().trim().max(1000).refine((value) => value.startsWith("/") || /^https:\/\//i.test(value), "URL must be an internal path or HTTPS URL.");
const localizedItem = z.object({
  key: z.string().trim().min(1).max(80),
  icon: z.string().trim().max(40).optional(),
  imageUrl: safeImageUrl.optional(),
  ctaHref: safeHref.optional(),
  en: localizedCopy,
  bn: localizedCopy,
}).strict();
const cmsBaseFields = z.object({
  kind: z.enum(["banner", "homepage-section"]),
  sectionKey: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80).optional(),
  sectionType: z.enum(["hero", "banner", "product-section", "category-section", "brand-section", "promotion", "cta", "testimonials", "trust", "newsletter"]).optional(),
  placement: z.string().trim().min(1).max(80),
  title: z.string().trim().max(200).optional(),
  subtitle: z.string().trim().max(300).optional(),
  body: z.string().trim().max(3000).optional(),
  media: objectId.nullable().optional(),
  ctaLabel: z.string().trim().max(80).optional(),
  ctaHref: safeHref.optional(),
  translations: z.object({ en: localizedCopy, bn: localizedCopy }).strict().optional(),
  items: z.array(localizedItem).max(12),
  selection: z.object({
    source: z.enum(["featured", "new-arrival", "bestseller", "trending", "flash", "accessories", "category", "brand", "manual"]),
    category: objectId.optional(),
    brand: objectId.optional(),
    products: z.array(objectId).max(24).default([]),
  }).strict().optional(),
  enabled: z.boolean(),
  sortOrder: z.number().int().min(0),
  status: z.enum(["draft", "published", "archived"]),
}).strict();
const cmsFields = cmsBaseFields.extend({
  items: z.array(localizedItem).max(12).default([]),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
  status: z.enum(["draft", "published", "archived"]).default("draft"),
}).strict();
const validateCms = (value: z.infer<typeof cmsFields>, context: z.RefinementCtx) => {
  const hasCtaLabel = Boolean(value.ctaLabel || value.translations?.en.ctaLabel || value.translations?.bn.ctaLabel);
  if (hasCtaLabel !== Boolean(value.ctaHref)) context.addIssue({ code: "custom", path: ["ctaHref"], message: "CTA label and URL must be supplied together." });
  if (value.sectionKey && (!value.sectionType || !value.translations)) context.addIssue({ code: "custom", path: ["translations"], message: "Managed sections require a type plus English and Bangla content." });
};
export const cmsInputSchema = cmsFields.superRefine(validateCms);
export const cmsUpdateSchema = cmsBaseFields.partial().strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export const mediaInputSchema = z.object({
  kind: z.enum(["image", "video", "document"]),
  purpose: z.enum(mediaPurposes).default("general"),
  storageProvider: z.string().trim().min(1).max(80).refine(
    (provider) => !["cloudinary", "s3", "local", "test"].includes(provider.toLowerCase()),
    "Managed media files must be added through the upload endpoint.",
  ),
  storageKey: z.string().trim().min(1).max(500),
  publicUrl: z.string().trim().url().max(2000).optional(),
  mimeType: z.string().trim().min(1).max(120),
  sizeBytes: z.number().int().min(0),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  alt: z.string().trim().max(180).optional(),
  status: z.enum(["uploading", "processing", "ready", "failed", "archived"]).default("ready"),
}).strict();
export const mediaUpdateSchema = mediaInputSchema.pick({ alt: true, purpose: true, status: true, publicUrl: true }).partial().refine((value) => Object.keys(value).length > 0, "At least one field is required.");
export const mediaUploadBodySchema = z.object({ purpose: z.enum(mediaPurposes), alt: z.string().trim().max(180).optional() }).strict();
export const mediaAssignmentSchema = z.object({
  targetType: z.enum(["product-gallery", "brand-logo", "category-image", "homepage-media", "site-logo", "favicon"]),
  targetId: objectId.optional(),
}).strict().superRefine((value, context) => {
  const needsTarget = ["product-gallery", "brand-logo", "category-image", "homepage-media"].includes(value.targetType);
  if (needsTarget !== Boolean(value.targetId)) context.addIssue({ code: "custom", path: ["targetId"], message: needsTarget ? "A target record is required." : "This assignment does not accept a target record." });
});

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const paletteSchema = z.object({
  primary: hex.optional(), primaryForeground: hex.optional(), secondary: hex.optional(), secondaryForeground: hex.optional(),
  accent: hex.optional(), background: hex.optional(), surface: hex.optional(), surfaceRaised: hex.optional(), text: hex.optional(), mutedText: hex.optional(),
  border: hex.optional(), success: hex.optional(), warning: hex.optional(), error: hex.optional(),
}).strict();
export const themeUpdateSchema = z.object({
  mode: z.enum(["light", "dark", "system"]).optional(),
  buttonStyle: z.enum(["soft", "rounded", "pill"]).optional(),
  radiusPx: z.number().min(0).max(32).optional(),
  fontKey: z.enum(["inter", "system", "bangla-friendly"]).optional(),
  light: paletteSchema.optional(),
  dark: paletteSchema.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");
const publicPhone = z.string().trim().max(48).transform(normalizePublicPhone)
  .pipe(z.string().regex(internationalPhonePattern, "Enter a Bangladesh mobile number or an international number starting with +."));

const socialUrl = (platform: StoreSocialPlatform) => z.string().trim().max(500)
  .refine((value) => isStoreSocialUrl(platform, value), `Enter a valid HTTPS ${storeSocialPlatforms[platform]} link.`).nullable().optional();

const footerSettings = z.strictObject({
  email: z.string().trim().email().max(254).nullable().optional(),
  address: z.string().trim().min(1).max(400).nullable().optional(),
  details: z.string().trim().min(1).max(1000).nullable().optional(),
  socialLinks: z.strictObject({
    facebook: socialUrl("facebook"),
    instagram: socialUrl("instagram"),
    youtube: socialUrl("youtube"),
    tiktok: socialUrl("tiktok"),
  }).optional(),
});

export const settingsUpdateSchema = z.object({
  siteName: z.string().trim().min(1).max(120).optional(),
  logo: objectId.nullable().optional(),
  logoDisplay: z.enum(["text", "image-and-text", "image-only"]).optional(),
  favicon: objectId.nullable().optional(),
  supportEmail: z.string().trim().email().max(254).nullable().optional(),
  contactPhone: publicPhone.nullable().optional(),
  whatsappPhone: publicPhone.nullable().optional(),
  footer: footerSettings.optional(),
  defaultLocale: z.enum(["en", "bn"]).optional(),
  showLanguageToggle: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export type AdminListQuery = z.infer<typeof adminListQuerySchema>;
export type OrderListQuery = z.infer<typeof orderListQuerySchema>;
export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>;
export type CouponInput = z.infer<typeof couponInputSchema>;
export type CmsInput = z.infer<typeof cmsInputSchema>;
export type MediaInput = z.infer<typeof mediaInputSchema>;
export type MediaUploadInput = z.infer<typeof mediaUploadBodySchema>;
export type MediaAssignmentInput = z.infer<typeof mediaAssignmentSchema>;
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;
