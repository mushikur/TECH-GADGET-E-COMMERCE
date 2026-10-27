import * as repository from "../repositories/storefront-config.repository.js";

type PublicMedia = {
  _id?: unknown;
  kind?: unknown;
  publicUrl?: unknown;
  alt?: unknown;
  width?: unknown;
  height?: unknown;
  status?: unknown;
};

const id = (value: unknown) => value == null ? null : String(value);
const safeHref = (value: unknown) => typeof value === "string" && (value.startsWith("/") || /^https:\/\//i.test(value)) ? value : null;
const publicImage = (value: unknown) => {
  if (!value || typeof value !== "object") return null;
  const media = value as PublicMedia;
  if (media.kind !== "image" || media.status !== "ready" || typeof media.publicUrl !== "string" || !/^https?:\/\//i.test(media.publicUrl)) return null;
  return {
    id: id(media._id),
    url: media.publicUrl,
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

export async function getStorefrontConfig() {
  const [settings, sections] = await Promise.all([
    repository.storefrontSettings(),
    repository.publishedHomepageSections(),
  ]);

  return {
    brand: {
      name: settings?.siteName ?? "Tech Gadget",
      defaultLocale: settings?.defaultLocale ?? "en",
      logo: publicImage(settings?.logo),
      favicon: publicImage(settings?.favicon),
    },
    theme: settings?.theme ?? null,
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
