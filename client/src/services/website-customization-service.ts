import type { ApiSuccess, StoreFooterSettings } from "@tech-commerce/shared";

import { apiClient } from "./api-client";

export type WebsiteLocale = "en" | "bn";
export type WebsiteSectionType = "hero" | "banner" | "product-section" | "category-section" | "brand-section" | "promotion" | "cta" | "testimonials" | "trust" | "newsletter";

export interface WebsiteMedia {
  id: string | null;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
}

export interface WebsiteCopy {
  eyebrow?: string;
  title: string;
  description?: string;
  ctaLabel?: string;
}

export interface WebsiteSectionItem {
  key: string;
  icon?: string;
  imageUrl?: string;
  ctaHref?: string;
  en: WebsiteCopy;
  bn: WebsiteCopy;
}

export interface WebsiteSection {
  id: string;
  key: string;
  type: WebsiteSectionType;
  enabled: boolean;
  sortOrder: number;
  content: Record<WebsiteLocale, WebsiteCopy>;
  items: WebsiteSectionItem[];
  media: WebsiteMedia | null;
  ctaHref: string | null;
  selection: {
    source: string | null;
    category: string | null;
    brand: string | null;
    products: string[];
  } | null;
}

export interface WebsiteThemeSettings {
  mode?: "light" | "dark" | "system";
  buttonStyle?: "soft" | "rounded" | "pill";
  radiusPx?: number;
  fontKey?: "inter" | "system" | "bangla-friendly";
  light?: Record<string, string>;
  dark?: Record<string, string>;
}

export type StoreLogoDisplay = "text" | "image-and-text" | "image-only";

export interface WebsiteCustomization {
  brand: {
    name: string;
    defaultLocale: WebsiteLocale;
    showLanguageToggle?: boolean;
    logo: WebsiteMedia | null;
    logoDisplay?: StoreLogoDisplay;
    favicon: WebsiteMedia | null;
  };
  theme: WebsiteThemeSettings | null;
  contact?: { phone: string | null; whatsappPhone: string | null };
  footer?: StoreFooterSettings;
  homepage: { sections: WebsiteSection[] };
}

export async function getWebsiteCustomization() {
  const response = await apiClient.get<ApiSuccess<WebsiteCustomization>>("/storefront/config");
  return response.data.data;
}
