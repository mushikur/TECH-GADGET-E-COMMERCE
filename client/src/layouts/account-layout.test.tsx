// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, Route, Routes } from "react-router";

import { AccountLayout } from "./account-layout";

vi.mock("@/hooks/use-auth", () => ({
  useAuth: () => ({ user: { displayName: "Nova Buyer", role: "customer" } }),
}));
afterEach(cleanup);

describe("customer account layout", () => {
  it("exposes every account destination in both desktop and mobile navigation", () => {
    render(<MemoryRouter initialEntries={["/account"]}><Routes><Route path="/account" element={<AccountLayout />}><Route index element={<p>Account overview</p>} /></Route></Routes></MemoryRouter>);
    expect(screen.getByText("Welcome back, Nova")).toBeTruthy();
    for (const label of ["Dashboard", "Profile", "Orders", "Track order", "Wishlist", "Addresses", "Reviews", "Returns", "Security"]) {
      expect(screen.getAllByRole("link", { name: label })).toHaveLength(2);
    }
    expect(screen.getByText("Account overview")).toBeTruthy();
  });
});
