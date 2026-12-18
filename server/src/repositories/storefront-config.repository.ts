import { CmsBlock, SiteSettings } from "../models/index.js";

export const storefrontSettings = () => SiteSettings.findOne({ key: "main" })
  .select("siteName logo logoDisplay favicon defaultLocale showLanguageToggle theme contactPhone whatsappPhone footer")
  .populate("logo favicon", "kind publicUrl alt width height status storageProvider storageKey")
  .lean();

export const storefrontName = () => SiteSettings.findOne({ key: "main" }).select("siteName").lean();

export const publishedHomepageSections = (now = new Date()) => CmsBlock.find({
  sectionKey: { $type: "string" },
  status: "published",
  $and: [
    { $or: [{ startsAt: { $exists: false } }, { startsAt: null }, { startsAt: { $lte: now } }] },
    { $or: [{ endsAt: { $exists: false } }, { endsAt: null }, { endsAt: { $gt: now } }] },
  ],
})
  .select("sectionKey sectionType translations items media ctaHref selection enabled sortOrder")
  .populate("media", "kind publicUrl alt width height status storageProvider storageKey")
  .sort({ sortOrder: 1, createdAt: 1 })
  .lean();
