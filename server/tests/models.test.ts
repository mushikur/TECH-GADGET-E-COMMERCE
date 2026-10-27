import { Types } from "mongoose";
import { describe, expect, it } from "vitest";

import {
  AnalyticsEvent, Brand, Cart, Category, CmsBlock, Coupon, CourierProvider, DeliveryRule,
  DeliveryZone, InventoryMovement, MediaAsset, Notification, Order, Payment, Product,
  ProductVariant, Review, Shipment, SiteSettings, User, Wishlist,
} from "../src/models/index.js";

const id = () => new Types.ObjectId();
const validProduct = () => ({
  name: "Wireless Earbuds", slug: "wireless-earbuds", sku: "EAR-001", brand: id(), category: id(),
  basePrice: 429000, salePrice: 349000, costPrice: 220000, stock: 10,
});
const validVariant = () => ({
  product: id(), attributes: [{ name: "Color", value: "Black" }, { name: "Battery", value: "20 Hours" }],
  sku: "EAR-BLK-001", price: 349000, costPrice: 220000, stock: 4,
});
const validOrder = () => ({
  orderNumber: "TEC-100001", customer: id(),
  items: [{ product: id(), productNameSnapshot: "Wireless Earbuds", skuSnapshot: "EAR-001", unitPriceSnapshot: 349000, costPriceSnapshot: 220000, quantity: 2, lineTotal: 698000 }],
  shippingAddressSnapshot: { recipientName: "A Customer", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
  deliverySnapshot: { ruleName: "Dhanmondi", scope: "area", locationCode: "DHAKA-DHANMONDI", locationLabel: "Dhanmondi, Dhaka", baseFee: 8000, weightFee: 0, freeDeliveryApplied: false, fee: 8000, etaMinDays: 1, etaMaxDays: 3 },
  paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" },
  subtotal: 698000, shippingTotal: 8000, discountTotal: 10000, grandTotal: 696000,
});

describe("Phase 03 model registry", () => {
  it("registers only the consolidated domain models", () => {
    expect([
      User, Category, Brand, Product, ProductVariant, InventoryMovement, Cart, Wishlist, Order,
      DeliveryZone, DeliveryRule, CourierProvider, Payment, Shipment, Coupon, Review, CmsBlock,
      SiteSettings, MediaAsset, Notification, AnalyticsEvent,
    ].every((item) => Boolean(item.modelName))).toBe(true);
  });

  it("defines focused unique and query indexes", () => {
    const hasIndex = (model: typeof Product, keys: Record<string, number>, unique?: boolean) =>
      model.schema.indexes().some(([fields, options]) => JSON.stringify(fields) === JSON.stringify(keys) && (unique === undefined || options.unique === unique));
    expect(hasIndex(Product, { sku: 1 }, true)).toBe(true);
    expect(hasIndex(Product, { slug: 1 }, true)).toBe(true);
    expect(hasIndex(Product, { category: 1, status: 1, createdAt: -1 })).toBe(true);
    expect(hasIndex(Product, { brand: 1, status: 1 })).toBe(true);
    expect(hasIndex(Product, { status: 1, basePrice: 1 })).toBe(true);
    expect(Order.schema.indexes().some(([fields, options]) => fields.orderNumber === 1 && options.unique)).toBe(true);
    expect(User.schema.indexes().some(([fields, options]) => fields.phone === 1 && options.unique)).toBe(true);
    expect(Payment.schema.indexes().some(([fields]) => fields.status === 1)).toBe(true);
    expect(Shipment.schema.indexes().some(([fields]) => fields.status === 1)).toBe(true);
  });
});

describe("schema validation", () => {
  it("validates user identity, role, and ObjectIds", async () => {
    await expect(new User({ displayName: "Missing contact" }).validate()).rejects.toThrow();
    await expect(new User({ displayName: "Customer", phone: "01712345678" }).validate()).rejects.toThrow();
    await expect(new User({ displayName: "Customer", email: "customer@example.com", adminPermissions: ["orders:write"] }).validate()).rejects.toThrow();
    await expect(new Product({ ...validProduct(), brand: "not-an-object-id" }).validate()).rejects.toThrow();
    await expect(new User({ displayName: "Admin", email: "admin@example.com", role: "admin", adminPermissions: ["orders:write"] }).validate()).resolves.toBeUndefined();
  });

  it("rejects invalid prices, stock, slugs, and variant attributes", async () => {
    await expect(new Product({ ...validProduct(), salePrice: 500000 }).validate()).rejects.toThrow();
    await expect(new Product({ ...validProduct(), stock: -1 }).validate()).rejects.toThrow();
    await expect(new Product({ ...validProduct(), basePrice: 1.5 }).validate()).rejects.toThrow();
    await expect(new Product({ ...validProduct(), slug: "Not a slug" }).validate()).rejects.toThrow();
    await expect(new Product({ ...validProduct(), hasVariants: true }).validate()).rejects.toThrow();
    await expect(new ProductVariant({ ...validVariant(), attributes: [] }).validate()).rejects.toThrow();
    await expect(new ProductVariant({ ...validVariant(), attributes: [{ name: "Color", value: "Black" }, { name: "color", value: "White" }] }).validate()).rejects.toThrow();
    await expect(new ProductVariant({ ...validVariant(), reservedStock: 5 }).validate()).rejects.toThrow();

    const variant = new ProductVariant(validVariant());
    await variant.validate();
    expect(variant.combinationKey).toBe('[["battery","20 hours"],["color","black"]]');
  });

  it("validates carts, delivery, coupons, reviews, and theme settings", async () => {
    const product = id();
    await expect(new Cart({ customer: id(), items: [{ product, quantity: 1 }, { product, quantity: 2 }] }).validate()).rejects.toThrow();
    await expect(new Cart({ items: [] }).validate()).rejects.toThrow();
    await expect(new Cart({ guestTokenHash: "guest-session-hash", items: [] }).validate()).resolves.toBeUndefined();
    await expect(new DeliveryRule({ scope: "area", fee: 5000, etaMinDays: 2, etaMaxDays: 1 }).validate()).rejects.toThrow();
    const rule = new DeliveryRule({ scope: "area", division: "Dhaka", district: "Dhaka", area: "Dhanmondi", fee: 5000, etaMinDays: 1, etaMaxDays: 2 });
    await rule.validate();
    expect(rule.matchKey).toBe("dhaka/dhaka/dhanmondi");
    await expect(new Coupon({ code: "TOO-MUCH", discountType: "percent", value: 101 }).validate()).rejects.toThrow();
    await expect(new Review({ product: id(), customer: id(), rating: 6, body: "Too high" }).validate()).rejects.toThrow();
    await expect(new SiteSettings({ siteName: "TEC", theme: { light: { primary: "orange" } } }).validate()).rejects.toThrow();
    await expect(new InventoryMovement({ product: id(), balance: "stock", delta: 0, quantityAfter: 4, reason: "sale" }).validate()).rejects.toThrow();
    await expect(new InventoryMovement({ product: id(), balance: "stock", delta: 1, quantityAfter: 4, reason: "reservation" }).validate()).rejects.toThrow();
  });

  it("requires accurate historical order snapshots and totals", async () => {
    const order = new Order(validOrder());
    await expect(order.validate()).resolves.toBeUndefined();
    expect(order.items[0]?.productNameSnapshot).toBe("Wireless Earbuds");
    expect(order.items[0]?.costPriceSnapshot).toBe(220000);
    await expect(new Order({ ...validOrder(), subtotal: 1 }).validate()).rejects.toThrow();
    await expect(new Order({ ...validOrder(), items: [] }).validate()).rejects.toThrow();
    await expect(new Order({ ...validOrder(), shippingTotal: 7000 }).validate()).rejects.toThrow();
  });
});
