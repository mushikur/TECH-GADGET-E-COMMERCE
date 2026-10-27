// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { OrderInvoice } from "./order-invoice";
import type { AdminOrderDetail } from "@/services/admin-platform-service";

const order = {
  id: "order-1", invoiceNumber: "INV-NT-20261023-TEST", orderNumber: "NT-20261023-TEST", status: "processing", placedAt: "2026-10-23T10:00:00.000Z", updatedAt: "2026-10-23T10:30:00.000Z", currency: "BDT",
  brand: { name: "Nova Tech" }, customer: { name: "A customer with a long name", phone: "+8801712345678", email: "customer@example.test" },
  address: { recipientName: "A customer with a long name", phone: "+8801712345678", line1: "A deliberately long apartment and street address for wrapping verification", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
  delivery: { ruleName: "Inside Dhaka", scope: "area", locationLabel: "Dhanmondi", baseFee: 6000, weightFee: 0, fee: 6000, freeDeliveryApplied: false, etaMinDays: 1, etaMaxDays: 2 },
  items: [{ id: "item-1", productId: "product-1", variantId: "variant-1", name: "Ultra Premium Noise Cancelling Headphones with an intentionally long product name", sku: "HEADPHONE-BLACK-512", attributes: [{ name: "Color", value: "Midnight Black" }, { name: "Storage", value: "512GB" }], quantity: 2, unitPrice: 250000, lineTotal: 500000, warranty: { durationMonths: 12, terms: "Official service warranty" } }, { id: "item-2", productId: "product-2", name: "USB-C Cable", sku: "CABLE-01", attributes: [], quantity: 1, unitPrice: 20000, lineTotal: 20000 }],
  totals: { subtotal: 520000, discount: 20000, delivery: 6000, paymentCharge: 0, tax: 0, grandTotal: 506000 }, paymentMethod: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" }, paymentStatus: "unpaid", payments: [], returns: [], timeline: [],
} satisfies AdminOrderDetail;

describe("OrderInvoice", () => {
  afterEach(cleanup);
  it("renders snapshot products, variants, warranty, discount, delivery, and totals", () => {
    render(<OrderInvoice order={order} />);
    expect(screen.getByText(order.invoiceNumber)).toBeTruthy();
    expect(screen.getByText(/intentionally long product name/i)).toBeTruthy();
    expect(screen.getByText(/Color: Midnight Black/)).toBeTruthy();
    expect(screen.getByText(/12 months/)).toBeTruthy();
    expect(screen.getByText("Discount")).toBeTruthy();
    expect(screen.getAllByText("Delivery").length).toBeGreaterThan(1);
    expect(screen.getAllByText(/BDT/).length).toBeGreaterThan(3);
  });

  it("marks the thermal layout for dedicated receipt print rules", () => {
    render(<OrderInvoice order={order} layout="thermal" />);
    expect(screen.getByTestId("order-invoice").classList.contains("invoice-sheet--thermal")).toBe(true);
  });
});
