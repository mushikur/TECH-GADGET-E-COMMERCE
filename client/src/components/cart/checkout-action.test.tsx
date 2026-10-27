// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";

import { CheckoutAction } from "./checkout-action";

describe("CheckoutAction", () => {
  it("does not render a navigation link for an invalid cart", () => {
    render(<MemoryRouter><CheckoutAction valid={false} /></MemoryRouter>);
    expect((screen.getByRole("button", { name: /continue to checkout/i }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole("link", { name: /continue to checkout/i })).toBeNull();
  });

  it("links to checkout and invokes the drawer close callback for a valid cart", () => {
    const onNavigate = vi.fn();
    render(<MemoryRouter><CheckoutAction valid onNavigate={onNavigate} /></MemoryRouter>);
    const link = screen.getByRole("link", { name: /continue to checkout/i });
    expect(link.getAttribute("href")).toBe("/checkout");
    link.click();
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});

