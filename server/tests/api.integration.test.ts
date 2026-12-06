import { randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { env } from "../src/config/env.js";
import { authenticate, authorize } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { AuthSession, Brand, Category, MediaAsset, Order, Product, ProductVariant, Review, User } from "../src/models/index.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) {
    throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
  }
}

const integration = uri ? describe : describe.skip;

integration("versioned catalog and authentication API integration", () => {
  const suffix = randomUUID().slice(0, 8);
  let categoryId: mongoose.Types.ObjectId;
  let featuredSlug: string;
  let draftSlug: string;
  let userId: mongoose.Types.ObjectId;

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), Brand.init(), Category.init(), Product.init(), ProductVariant.init(), MediaAsset.init(), Review.init()]);
    const brand = await Brand.create({ name: "API Test Brand", slug: `api-brand-${suffix}` });
    const category = await Category.create({ name: "API Test Audio", slug: `api-audio-${suffix}` });
    const media = await MediaAsset.create({ kind: "image", storageProvider: "test", storageKey: `orbit-${suffix}.webp`, publicUrl: "https://example.test/orbit.webp", mimeType: "image/webp", sizeBytes: 100, width: 1200, height: 1200, alt: "Orbit Pods", status: "ready" });
    categoryId = category._id;

    const base = { brand: brand._id, category: category._id, costPrice: 100, stock: 3, status: "active" as const };
    featuredSlug = `orbit-pods-${suffix}`;
    draftSlug = `hidden-pods-${suffix}`;
    const createdProducts = await Product.create([
      { ...base, name: "Orbit Pods", slug: featuredSlug, sku: `ORB-${suffix}`, basePrice: 200, salePrice: 150, featured: true, salesCount: 8, warranty: { durationMonths: 24 }, images: [{ asset: media._id, alt: "Orbit Pods in graphite", sortOrder: 0 }] },
      { ...base, name: "Nova Keyboard", slug: `nova-keyboard-${suffix}`, sku: `NOV-${suffix}`, basePrice: 300, stock: 0, hasVariants: true, warranty: { durationMonths: 12 } },
      { ...base, name: "Zen Charger", slug: `zen-charger-${suffix}`, sku: `ZEN-${suffix}`, basePrice: 400 },
      { ...base, name: "Hidden Pods", slug: draftSlug, sku: `HID-${suffix}`, basePrice: 100, status: "draft" as const },
    ]);
    const user = await User.create({ displayName: "API Test User", email: `api-${suffix}@example.test` });
    userId = user._id;
    const order = await Order.create({
      orderNumber: `API-${suffix}`.toUpperCase(), customer: user._id,
      items: [{ product: createdProducts[0]!._id, productNameSnapshot: "Orbit Pods", skuSnapshot: `ORB-${suffix}`, unitPriceSnapshot: 150, costPriceSnapshot: 100, quantity: 1, lineTotal: 150 }],
      shippingAddressSnapshot: { recipientName: "API Test User", phone: "+8801700000000", line1: "Test address", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Test delivery", scope: "default", locationCode: "TEST-LOCATION", locationLabel: "Test location", baseFee: 0, weightFee: 0, freeDeliveryApplied: false, fee: 0, etaMinDays: 1, etaMaxDays: 1 },
      paymentMethodSnapshot: "cash-on-delivery", paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" },
      paymentStatus: "paid", subtotal: 150, shippingTotal: 0, paymentCharge: 0, discountTotal: 0, taxTotal: 0, grandTotal: 150,
      status: "delivered", statusHistory: [{ status: "delivered", actorRole: "system", note: "Integration test purchase delivered." }],
    });
    await Review.create({ product: createdProducts[0]!._id, customer: user._id, order: order._id, rating: 5, body: "Excellent sound and fit.", status: "approved", verifiedPurchase: true });
    await ProductVariant.create({ product: createdProducts[1]!._id, attributes: [{ name: "Color", value: "White" }, { name: "Storage", value: "128GB" }], sku: `NOV-${suffix}-WT`, price: 300, costPrice: 100, stock: 6, status: "active" });
    await ProductVariant.create({ product: createdProducts[1]!._id, attributes: [{ name: "Color", value: "Black" }, { name: "Storage", value: "256GB" }], sku: `NOV-${suffix}-BK`, price: 350, costPrice: 110, stock: 6, status: "active" });
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("reports a connected database when the API is ready", async () => {
    const response = await request(createApp()).get("/api/v1/health").expect(200);
    expect(response.body.data).toMatchObject({ status: "healthy", database: "connected", environment: "test" });
  });

  it("paginates, filters, sorts, and searches only published products", async () => {
    const app = createApp();
    const category = String(categoryId);
    const page = await request(app).get(`/api/v1/products?category=${category}&page=2&limit=1&sort=base_price_asc`).expect(200);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.data[0].name).toBe("Nova Keyboard");
    expect(page.body.data[0]).not.toHaveProperty("costPrice");
    expect(page.body.meta.pagination).toEqual({ page: 2, limit: 1, total: 3, totalPages: 3, hasNextPage: true, hasPreviousPage: true });

    const search = await request(app).get(`/api/v1/products?category=${category}&q=Orbit&featured=true`).expect(200);
    expect(search.body.data.map((item: { slug: string }) => item.slug)).toEqual([featuredSlug]);
    expect(search.body.meta.pagination.total).toBe(1);
  });

  it("returns a public product by slug and hides draft products", async () => {
    const app = createApp();
    const product = await request(app).get(`/api/v1/products/${featuredSlug}`).expect(200);
    expect(product.body.data).toMatchObject({ name: "Orbit Pods", basePrice: 200, availableStock: 3, inStock: true, rating: 5, reviewCount: 1, brand: { name: "API Test Brand" }, category: { name: "API Test Audio" } });
    expect(product.body.data.images[0]).toMatchObject({ url: "https://example.test/orbit.webp", alt: "Orbit Pods in graphite", width: 1200, height: 1200 });
    expect(product.body.data.warranty.durationMonths).toBe(24);
    expect(product.body.data.reviews).toEqual([expect.objectContaining({ body: "Excellent sound and fit.", rating: 5 })]);
    expect(product.body.data.reviews[0]).not.toHaveProperty("customer");
    expect(product.body.data).not.toHaveProperty("costPrice");
    expect((await request(app).get(`/api/v1/products/${draftSlug}`).expect(404)).body.error.code).toBe("PRODUCT_NOT_FOUND");
  });

  it("combines discovery search, variant, stock, warranty, discount, rating, and sort filters", async () => {
    const app = createApp();
    const brandSearch = await request(app).get("/api/v1/products?q=API%20Test%20Brand&sort=relevance").expect(200);
    expect(brandSearch.body.meta.pagination.total).toBeGreaterThanOrEqual(3);
    const variant = await request(app).get("/api/v1/products?color=White&storage=128GB&availability=in_stock&sort=price_asc").expect(200);
    expect(variant.body.data.map((item: { name: string }) => item.name)).toContain("Nova Keyboard");
    const invalidCombination = await request(app).get(`/api/v1/products?category=${categoryId}&color=White&storage=256GB`).expect(200);
    expect(invalidCombination.body.data).toEqual([]);
    const premium = await request(app).get("/api/v1/products?minRating=4&minWarrantyMonths=24&minDiscountPercent=20&sort=rating_desc").expect(200);
    expect(premium.body.data.map((item: { slug: string }) => item.slug)).toContain(featuredSlug);
    const unavailable = await request(app).get("/api/v1/products?availability=out_of_stock").expect(200);
    expect(unavailable.body.data.every((item: { inStock: boolean }) => !item.inStock)).toBe(true);
  });

  it("checks the current account role and status, not only token claims", async () => {
    const app = express();
    app.get("/admin", authenticate, authorize("admin"), (_request, response) => response.json({ success: true }));
    app.use(errorHandler);
    const session = await AuthSession.create({ user: userId, refreshTokenHash: randomUUID().replaceAll("-", ""), expiresAt: new Date(Date.now() + 60_000) });
    const token = jwt.sign({ role: "admin", sid: String(session._id), ver: 0 }, env.JWT_ACCESS_SECRET, {
      subject: String(userId), issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE, expiresIn: "5m", algorithm: "HS256",
    });

    expect((await request(app).get("/admin").set("Authorization", `Bearer ${token}`).expect(403)).body.error.code).toBe("INSUFFICIENT_PERMISSIONS");
    await User.findByIdAndUpdate(userId, { role: "admin" });
    await request(app).get("/admin").set("Authorization", `Bearer ${token}`).expect(200);
    await User.findByIdAndUpdate(userId, { status: "disabled" });
    expect((await request(app).get("/admin").set("Authorization", `Bearer ${token}`).expect(401)).body.error.code).toBe("ACCOUNT_UNAVAILABLE");
  });
});
