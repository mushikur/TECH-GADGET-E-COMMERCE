import { DEFAULT_STORE_NAME, internationalPhonePattern, isStoreSocialUrl, storeSocialKeys } from "@tech-commerce/shared";

import * as repository from "../repositories/storefront-config.repository.js";
import { isLocalImageKey, localMediaEnabled, localMediaPublicUrl } from "../media/local-storage.js";

type PublicMedia = {
  _id?: unknown;
  kind?: unknown;
  publicUrl?: unknown;
  alt?: unknown;
  width?: unknown;
  height?: unknown;
  status?: unknown;
  storageProvider?: unknown;
  storageKey?: unknown;
};

const id = (value: unknown) => value == null ? null : String(value);
const publicPhone = (value?: string | null) => value && internationalPhonePattern.test(value) ? value : null;
const safeHref = (value: unknown) => typeof value === "string" && (value.startsWith("/") || /^https:\/\//i.test(value)) ? value : null;
const publicImage = (value: unknown) => {
  if (!value || typeof value !== "object") return null;
  const media = value as PublicMedia;
  if (media.kind !== "image" || media.status !== "ready" || typeof media.publicUrl !== "string" || !/^(\/images\/|https?:\/\/)/i.test(media.publicUrl)) return null;
  let url = media.publicUrl;
  if (media.storageProvider === "local") {
    if (!localMediaEnabled || typeof media.storageKey !== "string" || !isLocalImageKey(media.storageKey)) return null;
    url = localMediaPublicUrl(media.storageKey);
  }
  return {
    id: id(media._id),
    url,
    alt: typeof media.alt === "string" ? media.alt : "",
    width: typeof media.width === "number" ? media.width : null,
    height: typeof media.height === "number" ? media.height : null,
  };
};

const selection = (value: unknown) => {
  if (!value || typeof value !== "object") return null;
  const selected = value as { source?: unknown; category?: unknown; brand?: unknown; products?: unknown };
  return {
    source: typeof selected.source === "string" ? selected.source : null,
    category: id(selected.category),
    brand: id(selected.brand),
    products: Array.isArray(selected.products) ? selected.products.map(id).filter(Boolean) : [],
  };
};

export async function getStorefrontName() {
  const settings = await repository.storefrontName().catch(() => null);
  return settings?.siteName ?? DEFAULT_STORE_NAME;
}

export async function getStorefrontConfig() {
  const [settings, sections] = await Promise.all([
    repository.storefrontSettings(),
    repository.publishedHomepageSections(),
  ]);

  const logo = publicImage(settings?.logo);
  const logoDisplay = !logo
    ? "text"
    : settings?.logoDisplay === "image-only"
      ? "image-only"
      : "image-and-text";

  return {
    brand: {
      name: settings?.siteName ?? DEFAULT_STORE_NAME,
      defaultLocale: settings?.defaultLocale ?? "bn",
      showLanguageToggle: settings?.showLanguageToggle !== false,
      logo,
      logoDisplay,
      favicon: publicImage(settings?.favicon),
    },
    theme: settings?.theme ?? null,
    contact: {
      phone: publicPhone(settings?.contactPhone),
      whatsappPhone: publicPhone(settings?.whatsappPhone),
    },
    footer: {
      email: settings?.footer?.email ?? null,
      address: settings?.footer?.address ?? null,
      details: settings?.footer?.details ?? null,
      socialLinks: Object.fromEntries(storeSocialKeys.flatMap((platform) => {
        const url = settings?.footer?.socialLinks?.[platform];
        return url && isStoreSocialUrl(platform, url) ? [[platform, url]] : [];
      })),
    },
    homepage: {
      sections: sections.map((section) => ({
        id: id(section._id),
        key: section.sectionKey,
        type: section.sectionType,
        enabled: section.enabled,
        sortOrder: section.sortOrder,
        content: section.translations,
        items: section.items ?? [],
        media: publicImage(section.media),
        ctaHref: safeHref(section.ctaHref),
        selection: selection(section.selection),
      })),
    },
  };
}
