import { useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useMemo, type PropsWithChildren } from "react";

import { appConfig } from "@/config/app";
import { getWebsiteCustomization, type WebsiteCustomization } from "@/services/website-customization-service";
import { defaultTheme, type ThemeConfig, type ThemePalette } from "@/theme/config";
import { ThemeProvider } from "@/theme/theme-context";

const fallback: WebsiteCustomization = {
  brand: { name: appConfig.name, defaultLocale: "en", logo: null, favicon: null },
  theme: null,
  homepage: { sections: [] },
};

const fontFamilies = {
  inter: defaultTheme.fontSans,
  system: '"Segoe UI", system-ui, -apple-system, sans-serif',
  "bangla-friendly": '"Hind Siliguri", "Noto Sans Bengali", "Inter", sans-serif',
} as const;

function safePalette(mode: "light" | "dark", remote?: Record<string, string>): ThemePalette {
  const base = defaultTheme.colors[mode];
  const output = { ...base };
  for (const key of Object.keys(base) as Array<keyof ThemePalette>) {
    const value = remote?.[key];
    if (value && /^#[0-9a-f]{6}$/i.test(value)) output[key] = value;
  }
  return output;
}

function buildTheme(settings: WebsiteCustomization["theme"]): ThemeConfig {
  if (!settings) return defaultTheme;
  const fontKey = settings.fontKey && settings.fontKey in fontFamilies ? settings.fontKey : "inter";
  const radius = typeof settings.radiusPx === "number" ? Math.min(32, Math.max(0, settings.radiusPx)) : 16;
  return {
    ...defaultTheme,
    preferredMode: settings.mode ?? "system",
    buttonStyle: settings.buttonStyle ?? defaultTheme.buttonStyle,
    radius: `${radius}px`,
    fontSans: fontFamilies[fontKey],
    colors: { light: safePalette("light", settings.light), dark: safePalette("dark", settings.dark) },
  };
}

interface WebsiteCustomizationContextValue extends WebsiteCustomization {
  isLoading: boolean;
  isFallback: boolean;
}

const WebsiteCustomizationContext = createContext<WebsiteCustomizationContextValue | null>(null);

export function WebsiteCustomizationProvider({ children }: PropsWithChildren) {
  const query = useQuery({ queryKey: ["storefront-config"], queryFn: getWebsiteCustomization, staleTime: 5 * 60_000 });
  const customization = query.data ?? fallback;
  const theme = useMemo(() => buildTheme(customization.theme), [customization.theme]);
  const value = useMemo(() => ({ ...customization, isLoading: query.isPending, isFallback: !query.data }), [customization, query.isPending, query.data]);

  useEffect(() => {
    document.title = customization.brand.name;
    const favicon = customization.brand.favicon?.url;
    let link = document.querySelector<HTMLLinkElement>('link[data-storefront-favicon="true"]');
    if (favicon) {
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        link.dataset.storefrontFavicon = "true";
        document.head.append(link);
      }
      link.href = favicon;
    } else {
      link?.remove();
    }
  }, [customization.brand.favicon?.url, customization.brand.name]);

  return <WebsiteCustomizationContext.Provider value={value}><ThemeProvider config={theme}>{children}</ThemeProvider></WebsiteCustomizationContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useWebsiteCustomization() {
  const context = useContext(WebsiteCustomizationContext);
  if (!context) throw new Error("useWebsiteCustomization must be used within WebsiteCustomizationProvider.");
  return context;
}
