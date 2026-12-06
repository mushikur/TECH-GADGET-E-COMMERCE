// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StoreContactLinks } from "./store-contact-links";

const config = vi.hoisted(() => ({ contact: { phone: "", whatsappPhone: "" } }));
vi.mock("@/contexts/website-customization-context", () => ({ useWebsiteCustomization: () => config }));
vi.mock("@/contexts/locale-context", () => ({ useLocale: () => ({ messages: { footer: { call: "Call us" } } }) }));
afterEach(cleanup);

describe("store contact buttons", () => {
  it.each([false, true])("opens both configured destinations with floating set to %s", (floating) => {
    config.contact = { phone: "+8801700000000", whatsappPhone: "+8801800000000" };
    render(<StoreContactLinks floating={floating} />);
    expect(screen.getByRole("link", { name: "Call us" }).getAttribute("href")).toBe("tel:+8801700000000");
    expect(screen.getByRole("link", { name: "WhatsApp" }).getAttribute("href")).toBe("https://wa.me/8801800000000");
  });

  it("omits both buttons when contact details are blank or malformed", () => {
    config.contact = { phone: "", whatsappPhone: "https://example.test" };
    render(<StoreContactLinks />);
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("includes the selected product, variant, quantity, and picture link in a WhatsApp draft", () => {
    config.contact = { phone: "", whatsappPhone: "+8801800000000" };
    render(<StoreContactLinks product={{
      name: "Travel Bag", sku: "BAG-BLUE", price: 99_000, quantity: 2, variant: "Color: Blue",
      description: "Easy to carry.", href: "/products/travel-bag?variant=123&photo=456", imageUrl: "https://cdn.example.test/blue.webp",
    }} />);
    const url = new URL(screen.getByRole("link", { name: "Order on WhatsApp" }).getAttribute("href")!);
    const draft = url.searchParams.get("text");
    expect(url.pathname).toBe("/8801800000000");
    expect(draft).toContain("Travel Bag\nProduct code: BAG-BLUE\nVariant: Color: Blue");
    expect(draft).toContain("Quantity: 2");
    expect(draft).toContain("/products/travel-bag?variant=123&photo=456");
    expect(draft).toContain("Product photo: https://cdn.example.test/blue.webp");
  });
});
