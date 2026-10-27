// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Pagination } from "./pagination";
import { PriceDisplay } from "./price-display";
import { ProductCard } from "./product-card";

afterEach(cleanup);

describe("commerce display components", () => {
  it("shows a price and a crossed-out higher original price", () => {
    const { container } = render(<PriceDisplay amount={3490} originalAmount={4290} />);
    expect(screen.getByText("BDT 3,490")).toBeTruthy();
    expect(container.querySelector("del")?.textContent?.replace(/\s/g, " ")).toBe("BDT 4,290");
  });

  it("keeps pagination keyboard-accessible and bounded", () => {
    const onPageChange = vi.fn();
    const { rerender } = render(<Pagination page={1} pageCount={4} onPageChange={onPageChange} />);
    expect((screen.getByRole("button", { name: "Previous page" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Page 3" }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    rerender(<Pagination page={4} pageCount={4} onPageChange={onPageChange} />);
    expect((screen.getByRole("button", { name: "Next page" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Page 4" }).getAttribute("aria-current")).toBe("page");
  });

  it("provides accessible wishlist and quick-add product actions", () => {
    const onWishlist = vi.fn();
    const onQuickAdd = vi.fn();
    render(<ProductCard title="Nova Buds" brand="Nova" category="Audio" price={10900} originalPrice={12900} rating={4.8} reviewCount={18} stock={4} onWishlist={onWishlist} onQuickAdd={onQuickAdd} />);

    fireEvent.click(screen.getByRole("button", { name: "Add Nova Buds to wishlist" }));
    fireEvent.click(screen.getByRole("button", { name: "Quick add Nova Buds" }));

    expect(onWishlist).toHaveBeenCalledOnce();
    expect(onQuickAdd).toHaveBeenCalledOnce();
    expect(screen.getByText("Only 4 left")).toBeTruthy();
  });
});
