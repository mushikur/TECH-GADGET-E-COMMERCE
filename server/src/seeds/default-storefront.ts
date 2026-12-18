import { CmsBlock, MediaAsset, SiteSettings } from "../models/index.js";

const DEFAULT_THEME = {
  mode: "system" as const,
  buttonStyle: "rounded" as const,
  radiusPx: 16,
  fontKey: "inter" as const,
  light: {
    primary: "#bd4d28",
    primaryForeground: "#fffaf6",
    secondary: "#242528",
    secondaryForeground: "#fffaf6",
    accent: "#f7c5a6",
    background: "#f8f7f4",
    surface: "#fffdfb",
    surfaceRaised: "#ffffff",
    text: "#232427",
    mutedText: "#666a70",
    border: "#e5e2dd",
    success: "#257a5c",
    warning: "#a76320",
    error: "#b74047",
  },
  dark: {
    primary: "#f19b72",
    primaryForeground: "#211c1a",
    secondary: "#e9e5df",
    secondaryForeground: "#242528",
    accent: "#754934",
    background: "#191a1c",
    surface: "#232426",
    surfaceRaised: "#2b2c2f",
    text: "#f5f2ee",
    mutedText: "#b9b7b3",
    border: "#454548",
    success: "#87d6ae",
    warning: "#f0ba77",
    error: "#f49ca1",
  },
};

const DEFAULT_HERO_SLIDES = [
  {
    key: "slide-1",
    icon: "slide",
    imageUrl: "/images/storefront/default-hero-1.webp",
    ctaHref: "/shop",
    en: { eyebrow: "Collections for everyday life", title: "Little upgrades. Better days.", ctaLabel: "Shop the collection" },
    bn: { eyebrow: "দৈনন্দিন জীবনের পছন্দের পণ্য", title: "ছোট পরিবর্তন, আরও সুন্দর দিন।", ctaLabel: "কালেকশন দেখুন" },
  },
  {
    key: "slide-2",
    icon: "slide",
    imageUrl: "/images/storefront/hero-tech-collection.jpg",
    ctaHref: "/shop",
    en: { eyebrow: "Featured", title: "New collection", ctaLabel: "Shop now" },
    bn: { eyebrow: "ফিচার্ড", title: "নতুন কালেকশন", ctaLabel: "এখনই কিনুন" },
  },
  {
    key: "slide-3",
    icon: "slide",
    imageUrl: "/images/storefront/hero-pastel-market.webp",
    ctaHref: "/shop",
    en: { eyebrow: "Featured", title: "New collection", ctaLabel: "Shop now" },
    bn: { eyebrow: "ফিচার্ড", title: "নতুন কালেকশন", ctaLabel: "এখনই কিনুন" },
  },
  {
    key: "slide-4",
    icon: "slide",
    imageUrl: "/images/storefront/hero-ice-blue.webp",
    ctaHref: "/shop",
    en: { eyebrow: "Featured", title: "New collection", ctaLabel: "Shop now" },
    bn: { eyebrow: "ফিচার্ড", title: "নতুন কালেকশন", ctaLabel: "এখনই কিনুন" },
  },
];

const DEFAULT_SECTIONS = [
  {
    sectionKey: "hero",
    sectionType: "hero" as const,
    enabled: true,
    sortOrder: 0,
    ctaHref: "/shop",
    translations: {
      en: { eyebrow: "Collections for everyday life", title: "Little upgrades. Better days.", ctaLabel: "Shop the collection" },
      bn: { eyebrow: "দৈনন্দিন জীবনের পছন্দের পণ্য", title: "ছোট পরিবর্তন, আরও সুন্দর দিন।", ctaLabel: "কালেকশন দেখুন" },
    },
    items: DEFAULT_HERO_SLIDES,
  },
  {
    sectionKey: "categories",
    sectionType: "category-section" as const,
    enabled: true,
    sortOrder: 10,
    translations: {
      en: { eyebrow: "Departments", title: "Shop by category" },
      bn: { eyebrow: "পণ্যের বিভাগ", title: "ক্যাটাগরি অনুযায়ী কিনুন" },
    },
    items: [],
  },
  {
    sectionKey: "all-products",
    sectionType: "product-section" as const,
    enabled: true,
    sortOrder: 20,
    translations: {
      en: { title: "All products" },
      bn: { title: "সব পণ্য" },
    },
    items: [],
  },
  {
    sectionKey: "best-sellers",
    sectionType: "product-section" as const,
    enabled: true,
    sortOrder: 30,
    translations: {
      en: { eyebrow: "Customer favourites", title: "Best sellers" },
      bn: { eyebrow: "ক্রেতাদের প্রিয়", title: "বেস্ট সেলার" },
    },
    selection: { source: "bestseller" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "accessories",
    sectionType: "product-section" as const,
    enabled: true,
    sortOrder: 40,
    translations: {
      en: { eyebrow: "The finishing layer", title: "Accessories" },
      bn: { eyebrow: "শেষ ছোঁয়া", title: "অ্যাক্সেসরিজ" },
    },
    selection: { source: "accessories" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "why",
    sectionType: "trust" as const,
    enabled: true,
    sortOrder: 50,
    translations: {
      en: { eyebrow: "Confidence, built in", title: "Why people choose us" },
      bn: { eyebrow: "নিশ্চয়তা, শুরু থেকেই", title: "কেন আমাদের বেছে নেবেন" },
    },
    items: [],
  },
  {
    sectionKey: "featured",
    sectionType: "product-section" as const,
    enabled: false,
    sortOrder: 60,
    translations: {
      en: { eyebrow: "Editor’s selection", title: "Featured products" },
      bn: { eyebrow: "সম্পাদকের পছন্দ", title: "বাছাই করা পণ্য" },
    },
    selection: { source: "featured" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "new-arrivals",
    sectionType: "product-section" as const,
    enabled: false,
    sortOrder: 70,
    translations: {
      en: { eyebrow: "Just landed", title: "New arrivals" },
      bn: { eyebrow: "এইমাত্র এসেছে", title: "নতুন কালেকশন" },
    },
    selection: { source: "new-arrival" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "trending",
    sectionType: "product-section" as const,
    enabled: false,
    sortOrder: 80,
    translations: {
      en: { eyebrow: "Now in rotation", title: "Trending products" },
      bn: { eyebrow: "এখন আলোচনায়", title: "ট্রেন্ডিং পণ্য" },
    },
    selection: { source: "trending" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "flash-deals",
    sectionType: "product-section" as const,
    enabled: false,
    sortOrder: 90,
    translations: {
      en: { eyebrow: "Limited-time pricing", title: "Flash deals" },
      bn: { eyebrow: "সীমিত সময়ের মূল্য", title: "ফ্ল্যাশ ডিল" },
    },
    selection: { source: "flash" as const, products: [] },
    items: [],
  },
  {
    sectionKey: "brands",
    sectionType: "brand-section" as const,
    enabled: false,
    sortOrder: 100,
    translations: {
      en: { eyebrow: "Names worth knowing", title: "Featured brands" },
      bn: { eyebrow: "আস্থার নাম", title: "ফিচার্ড ব্র্যান্ড" },
    },
    items: [],
  },
  {
    sectionKey: "promotion",
    sectionType: "promotion" as const,
    enabled: false,
    sortOrder: 110,
    translations: {
      en: { eyebrow: "On offer", title: "Everyday finds, better prices." },
      bn: { eyebrow: "বিশেষ অফার", title: "দরকারি পণ্য, সাশ্রয়ী দাম।" },
    },
    items: [],
  },
  {
    sectionKey: "testimonials",
    sectionType: "testimonials" as const,
    enabled: false,
    sortOrder: 120,
    translations: {
      en: { eyebrow: "From the community", title: "Loved after unboxing" },
      bn: { eyebrow: "আমাদের কমিউনিটি", title: "আনবক্সিংয়ের পরও প্রিয়" },
    },
    items: [],
  },
];

export async function seedDefaultStorefront(options: { force?: boolean } = {}) {
  const existingSettings = await SiteSettings.findOne({ key: "main" }).select("_id").lean();
  if (existingSettings && !options.force) {
    return { seeded: false };
  }

  const [logoAsset, faviconAsset, heroAsset] = await Promise.all([
    MediaAsset.findOneAndUpdate(
      { storageProvider: "bundled", storageKey: "storefront/default-logo.webp" },
      {
        $set: {
          kind: "image",
          purpose: "brand-logo",
          originalName: "default-logo.webp",
          storageProvider: "bundled",
          storageKey: "storefront/default-logo.webp",
          publicUrl: "/images/storefront/default-logo.webp",
          mimeType: "image/webp",
          sizeBytes: 62_464,
          width: 1920,
          height: 640,
          alt: "BD Point logo",
          status: "ready",
        },
      },
      { upsert: true, returnDocument: "after" },
    ),
    MediaAsset.findOneAndUpdate(
      { storageProvider: "bundled", storageKey: "storefront/default-favicon.webp" },
      {
        $set: {
          kind: "image",
          purpose: "favicon",
          originalName: "default-favicon.webp",
          storageProvider: "bundled",
          storageKey: "storefront/default-favicon.webp",
          publicUrl: "/images/storefront/default-favicon.webp",
          mimeType: "image/webp",
          sizeBytes: 40_960,
          width: 1254,
          height: 1254,
          alt: "BD Point favicon",
          status: "ready",
        },
      },
      { upsert: true, returnDocument: "after" },
    ),
    MediaAsset.findOneAndUpdate(
      { storageProvider: "bundled", storageKey: "storefront/default-hero-1.webp" },
      {
        $set: {
          kind: "image",
          purpose: "hero",
          originalName: "default-hero-1.webp",
          storageProvider: "bundled",
          storageKey: "storefront/default-hero-1.webp",
          publicUrl: "/images/storefront/default-hero-1.webp",
          mimeType: "image/webp",
          sizeBytes: 103_424,
          width: 1600,
          height: 900,
          alt: "Little upgrades. Better days.",
          status: "ready",
        },
      },
      { upsert: true, returnDocument: "after" },
    ),
  ]);

  await SiteSettings.findOneAndUpdate(
    { key: "main" },
    {
      $set: {
        key: "main",
        siteName: "BD Point",
        logo: logoAsset._id,
        logoDisplay: "image-only",
        favicon: faviconAsset._id,
        defaultLocale: "en",
        showLanguageToggle: false,
        currency: "BDT",
        contactPhone: "+8801601119598",
        whatsappPhone: "+8801601119598",
        footer: {
          email: "mdabufaysaljoy@gmail.com",
          address: "M-block",
          socialLinks: {},
        },
        theme: DEFAULT_THEME,
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  for (const section of DEFAULT_SECTIONS) {
    await CmsBlock.findOneAndUpdate(
      { sectionKey: section.sectionKey },
      {
        $set: {
          kind: "homepage-section",
          placement: "homepage",
          sectionKey: section.sectionKey,
          sectionType: section.sectionType,
          translations: section.translations,
          items: section.items,
          ...(section.sectionKey === "hero" ? { media: heroAsset._id } : {}),
          ...(section.ctaHref ? { ctaHref: section.ctaHref } : {}),
          ...(section.selection ? { selection: section.selection } : {}),
          enabled: section.enabled,
          sortOrder: section.sortOrder,
          status: "published",
        },
      },
      { upsert: true, returnDocument: "after" },
    );
  }

  return { seeded: true, sections: DEFAULT_SECTIONS.length };
}
