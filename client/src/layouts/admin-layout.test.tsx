// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

import { AdminLayout, adminNavigation } from "./admin-layout";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { displayName: "Nova Admin", role: "super-admin" }, logout: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock("@/contexts/website-customization-context", () => ({
  useWebsiteCustomization: () => ({ brand: { name: "Unique shop" } }),
}));
vi.mock("@/services/admin-platform-service", () => ({
  adminPlatformService: {
    notifications: vi.fn().mockResolvedValue([]),
    search: vi.fn().mockResolvedValue({ products: [], orders: [], customers: [], categories: [], brands: [] }),
    readNotification: vi.fn(),
  },
}));
afterEach(cleanup);

function renderAdmin(path = "/admin") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={[path]}><Routes><Route path="/admin" element={<AdminLayout />}><Route index element={<p>Dashboard content</p>} /><Route path="products/:id/edit" element={<p>Product editor</p>} /></Route></Routes></MemoryRouter></QueryClientProvider>);
}

describe("persistent admin layout", () => {
  it("exposes every module once on desktop and inside the mobile drawer", async () => {
    renderAdmin();
    expect(screen.getByText("Dashboard content")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Unique shop admin home" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unique shop admin menu" })).toBeTruthy();
    const expectedLabels = adminNavigation.map(({ label }) => label);
    const menuLabels = (menu: HTMLElement) => within(menu).getAllByRole("link", { hidden: true }).map((link) => link.textContent?.trim());
    expect(menuLabels(screen.getByRole("navigation", { name: "Admin navigation" }))).toEqual(expectedLabels);
    fireEvent.click(screen.getByRole("button", { name: "Open admin navigation" }));
    const menus = await waitFor(() => {
      const navigation = screen.getAllByRole("navigation", { name: "Admin navigation", hidden: true });
      expect(navigation).toHaveLength(2);
      return navigation;
    });
    expect(menus.map(menuLabels)).toEqual([expectedLabels, expectedLabels]);
  }, 10_000);

  it("keeps nested direct URLs inside the shell with an accurate breadcrumb", () => {
    renderAdmin("/admin/products/507f1f77bcf86cd799439011/edit");
    expect(screen.getByText("Product editor")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Breadcrumb" }).textContent).toContain("AdminProductsEdit");
    expect(screen.getByRole("navigation", { name: "Admin navigation" })).toBeTruthy();
  });
});
