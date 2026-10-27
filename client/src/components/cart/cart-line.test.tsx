// @vitest-environment jsdom

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CartLine } from "./cart-line";

const item = {
  id: "line-1", productId: "product-1", productName: "Orbit Keyboard", sku: "ORB-1",
  attributes: [{ name: "Color", value: "Graphite" }], quantity: 2, unitPrice: 200_000,
  lineTotal: 400_000, availableStock: 3, available: true,
};

describe("CartLine", () => {
  it("requests bounded quantity changes and removal", () => {
    const onQuantity = vi.fn();
    const onRemove = vi.fn();
    render(<CartLine item={item} onQuantity={onQuantity} onRemove={onRemove} />);
    fireEvent.click(screen.getByLabelText("Increase Orbit Keyboard quantity"));
    fireEvent.click(screen.getByLabelText("Decrease Orbit Keyboard quantity"));
    fireEvent.click(screen.getByLabelText("Remove Orbit Keyboard"));
    expect(onQuantity).toHaveBeenNthCalledWith(1, 3);
    expect(onQuantity).toHaveBeenNthCalledWith(2, 1);
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("shows stock issues accessibly", () => {
    render(<CartLine item={{ ...item, available: false, issue: "Currently out of stock." }} onQuantity={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toContain("Currently out of stock.");
  });
});
