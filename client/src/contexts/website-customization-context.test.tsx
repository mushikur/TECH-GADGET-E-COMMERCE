// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useTheme } from "@/theme/theme-context";
import { getWebsiteCustomization } from "@/services/website-customization-service";

import { useWebsiteCustomization, WebsiteCustomizationProvider } from "./website-customization-context";

vi.mock("@/services/website-customization-service", async () => {
  const actual = await vi.importActual<typeof import("@/services/website-customization-service")>("@/services/website-customization-service");
  return { ...actual, getWebsiteCustomization: vi.fn() };
});

function Probe() {
  const { brand, homepage } = useWebsiteCustomization();
  const { config } = useTheme();
  return <div>{brand.name}|{brand.defaultLocale}|{config.colors.light.primary}|{homepage.sections[0]?.content.bn.title}</div>;
}

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false }));
});
afterEach(() => { cleanup(); vi.clearAllMocks(); vi.unstubAllGlobals(); document.querySelector('link[data-storefront-favicon="true"]')?.remove(); });

describe("WebsiteCustomizationProvider", () => {
  it("applies server-approved brand, theme, favicon, and bilingual homepage content", async () => {
    vi.mocked(getWebsiteCustomization).mockResolvedValue({
      brand: { name: "Orbit Tech", defaultLocale: "bn", logo: null, favicon: { id: "media", url: "https://example.test/favicon.png", alt: "", width: 32, height: 32 } },
      theme: { mode: "light", buttonStyle: "pill", radiusPx: 24, fontKey: "bangla-friendly", light: { primary: "#123456" } },
      homepage: { sections: [{ id: "section", key: "hero", type: "hero", enabled: true, sortOrder: 0, content: { en: { title: "Future" }, bn: { title: "আগামী" } }, items: [], media: null, ctaHref: null, selection: null }] },
    });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><WebsiteCustomizationProvider><Probe /></WebsiteCustomizationProvider></QueryClientProvider>);
    await waitFor(() => expect(screen.getByText("Orbit Tech|bn|#123456|আগামী")).toBeTruthy());
    expect(document.title).toBe("Orbit Tech");
    expect(document.documentElement.dataset.buttonStyle).toBe("pill");
    expect(document.documentElement.style.getPropertyValue("--tc-radius")).toBe("24px");
    expect(document.querySelector<HTMLLinkElement>('link[data-storefront-favicon="true"]')?.href).toBe("https://example.test/favicon.png");
  });
});
