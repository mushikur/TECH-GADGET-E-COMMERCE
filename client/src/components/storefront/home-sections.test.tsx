// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";

import { BrandStrip, CategoryGrid } from "./home-sections";

beforeAll(() => {
  vi.stubGlobal("IntersectionObserver", class {
    observe() { /* viewport behavior is exercised in browser QA */ }
    unobserve() { /* viewport behavior is exercised in browser QA */ }
    disconnect() { /* viewport behavior is exercised in browser QA */ }
  });
});
afterAll(() => vi.unstubAllGlobals());
afterEach(cleanup);

describe("storefront discovery sections", () => {
  it("links database categories and fallback categories to useful catalog searches", () => {
    render(<MemoryRouter><CategoryGrid eyebrow="Discover" title="Categories" categories={[{ id: "507f1f77bcf86cd799439011", name: "Smartphones" }, { name: "Accessories" }]} /></MemoryRouter>);

    expect(screen.getByRole("link", { name: /Smartphones/ }).getAttribute("href")).toBe("/shop?category=507f1f77bcf86cd799439011");
    expect(screen.getByRole("link", { name: /Accessories/ }).getAttribute("href")).toBe("/shop?q=Accessories");
  });

  it("links known brands to server-filtered catalog results", () => {
    render(<MemoryRouter><BrandStrip eyebrow="Brands" title="Featured brands" brands={[{ id: "507f191e810c19729de860ea", name: "Nova" }, { name: "Sony" }]} /></MemoryRouter>);

    expect(screen.getByRole("link", { name: /Shop Nova/ }).getAttribute("href")).toBe("/shop?brand=507f191e810c19729de860ea");
    expect(screen.getByRole("link", { name: /Shop Sony/ }).getAttribute("href")).toBe("/shop?q=Sony");
  });
});
