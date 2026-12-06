import { randomUUID } from "node:crypto";

import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { Brand, Category, InventoryMovement, Order, Product, ProductVariant, User } from "../src/models/index.js";
import { seedDemoProducts } from "../src/seeds/demo-products.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) {
    throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
  }
}
const integration = uri ? describe : describe.skip;

integration("admin product management", () => {
  const suffix = randomUUID().slice(0, 8);
  const app = createApp();
  let token = "";
  let productId = "";
  let variantId = "";
  let brandId = "";
  let categoryId = "";
  const slug = `orbit-keyboard-${suffix}`;
  const sku = `ORBIT-KB-${suffix}`.toUpperCase();

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), Product.init(), ProductVariant.init(), InventoryMovement.init(), Order.init()]);
    const [brand, category] = await Promise.all([
      Brand.create({ name: `Orbit ${suffix}`, slug: `orbit-${suffix}`, status: "active" }),
      Category.create({ name: `Keyboards ${suffix}`, slug: `keyboards-${suffix}`, status: "active" }),
    ]);
    brandId = String(brand._id); categoryId = String(category._id);
    const email = `catalog-${suffix}@example.test`;
    await User.create({ displayName: "Catalog Manager", email, passwordHash: await hashPassword("CatalogSecure123"), role: "product-manager", passwordChangedAt: new Date() });
    const login = await request(app).post("/api/v1/auth/admin/login").send({ email, password: "CatalogSecure123" }).expect(200);
    token = login.body.data.accessToken as string;
  });

  afterAll(async () => { await mongoose.disconnect(); });

  it("creates a product with category-agnostic variants", async () => {
    const response = await request(app).post("/api/v1/admin/products").set("Authorization", `Bearer ${token}`).send({
      name: "Orbit Mechanical Keyboard", slug, sku, brand: brandId, category: categoryId,
      shortDescription: "A flexible mechanical keyboard.", specifications: [{ name: "Connectivity", value: "Tri-mode" }],
      features: ["Hot-swappable switches"], warranty: { durationMonths: 24, terms: "Limited hardware warranty." }, images: [], videos: [],
      basePrice: 1590000, salePrice: 1490000, costPrice: 950000, stock: 0, status: "active", featured: true, bestseller: false, newArrival: true,
      tags: ["keyboard"], seo: { title: "Orbit Mechanical Keyboard" },
      variants: [
        { attributes: [{ name: "Layout", value: "75%" }, { name: "Color", value: "Black" }, { name: "Switch", value: "Linear" }], sku: `${sku}-BL`, price: 1590000, salePrice: 1490000, costPrice: 950000, stock: 8, images: [], status: "active" },
        { attributes: [{ name: "Layout", value: "75%" }, { name: "Color", value: "White" }, { name: "Switch", value: "Tactile" }], sku: `${sku}-WT`, price: 1640000, costPrice: 990000, stock: 6, images: [], status: "active" },
      ],
    }).expect(201);
    productId = response.body.data.id as string;
    variantId = response.body.data.variants[0].id as string;
    expect(response.body.data).toMatchObject({ hasVariants: true, stock: 0, status: "active" });
    expect(response.body.data.variants[0].attributes).toHaveLength(3);
  });

  it("validates references and unique catalog identifiers", async () => {
    const duplicate = await request(app).post("/api/v1/admin/products").set("Authorization", `Bearer ${token}`).send({
      name: "Duplicate", slug: `${slug}-duplicate`, sku, brand: brandId, category: categoryId, specifications: [], features: [], warranty: { durationMonths: 0 }, images: [], videos: [], basePrice: 100, costPrice: 50, stock: 1, status: "draft", featured: false, bestseller: false, newArrival: false, tags: [], seo: {}, variants: [],
    }).expect(409);
    expect(duplicate.body.error.code).toBe("PRODUCT_CONFLICT");
    const invalid = await request(app).post("/api/v1/admin/products").set("Authorization", `Bearer ${token}`).send({
      name: "Invalid", slug: `${slug}-invalid`, sku: `${sku}-INVALID`, brand: new mongoose.Types.ObjectId(), category: categoryId, specifications: [], features: [], warranty: { durationMonths: 0 }, images: [], videos: [], basePrice: 100, costPrice: 50, stock: 1, status: "draft", featured: false, bestseller: false, newArrival: false, tags: [], seo: {}, variants: [],
    }).expect(422);
    expect(invalid.body.error.code).toBe("INVALID_PRODUCT_REFERENCE");
  });

  it("lists, reads, and updates all managed product data", async () => {
    const list = await request(app).get(`/api/v1/admin/products?q=${sku}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(list.body.data).toHaveLength(1);
    const detail = await request(app).get(`/api/v1/admin/products/${productId}`).set("Authorization", `Bearer ${token}`).expect(200);
    const variants = detail.body.data.variants.map((variant: Record<string, unknown>) => ({
      id: variant.id, attributes: variant.attributes, sku: variant.sku, barcode: variant.barcode,
      price: variant.price, salePrice: variant.salePrice, costPrice: variant.costPrice, stock: variant.stock,
      images: variant.images, weightGrams: variant.weightGrams, dimensions: variant.dimensions, status: variant.status,
    }));
    const updated = await request(app).patch(`/api/v1/admin/products/${productId}`).set("Authorization", `Bearer ${token}`).send({
      barcode: `BAR-${suffix}`, salePrice: 1390000, costPrice: 900000,
      warranty: { durationMonths: 30, terms: "Extended limited warranty." },
      specifications: [{ name: "Connectivity", value: "Tri-mode" }, { name: "Polling rate", value: "1000Hz" }],
      features: ["Hot-swappable switches", "Per-key lighting"], images: [], variants,
    }).expect(200);
    expect(updated.body.data).toMatchObject({ barcode: `BAR-${suffix}`, salePrice: 1390000, costPrice: 900000, warranty: { durationMonths: 30 } });
    expect(updated.body.data.specifications).toHaveLength(2);
  });

  it("audits variant stock updates", async () => {
    const response = await request(app).patch(`/api/v1/admin/products/${productId}/inventory`).set("Authorization", `Bearer ${token}`).send({ variantId, stock: 17, reason: "receipt", reference: `PO-${suffix}`, idempotencyKey: `inventory-${suffix}` }).expect(200);
    expect(response.body.data.variants.find((variant: { id: string }) => variant.id === variantId).stock).toBe(17);
    const movement = await InventoryMovement.findOne({ idempotencyKey: `inventory-${suffix}` });
    expect(movement).toMatchObject({ delta: 9, quantityAfter: 17, reason: "receipt" });
  });

  it("archives, restores, disables, enables, and duplicates products", async () => {
    expect((await request(app).post(`/api/v1/admin/products/${productId}/archive`).set("Authorization", `Bearer ${token}`).expect(200)).body.data.status).toBe("archived");
    expect((await request(app).post(`/api/v1/admin/products/${productId}/restore`).set("Authorization", `Bearer ${token}`).expect(200)).body.data.status).toBe("draft");
    expect((await request(app).post(`/api/v1/admin/products/${productId}/disable`).set("Authorization", `Bearer ${token}`).expect(200)).body.data.status).toBe("disabled");
    expect((await request(app).post(`/api/v1/admin/products/${productId}/enable`).set("Authorization", `Bearer ${token}`).expect(200)).body.data.status).toBe("active");
    const copy = await request(app).post(`/api/v1/admin/products/${productId}/duplicate`).set("Authorization", `Bearer ${token}`).expect(201);
    expect(copy.body.data).toMatchObject({ status: "draft", hasVariants: true });
    expect(copy.body.data.sku).not.toBe(sku);
    expect(copy.body.data.variants).toHaveLength(2);
  });

  it("soft-deletes without changing historical order snapshots", async () => {
    const customer = await User.create({ displayName: "Snapshot Buyer", email: `buyer-${suffix}@example.test`, role: "customer" });
    const order = await Order.create({
      orderNumber: `ORDER-${suffix}`.toUpperCase(), customer: customer._id,
      items: [{ product: productId, variant: variantId, productNameSnapshot: "Orbit Mechanical Keyboard", skuSnapshot: `${sku}-BL`, variantAttributesSnapshot: [{ name: "Color", value: "Black" }], imageSnapshot: { url: "https://example.test/orbit.webp", alt: "Orbit Keyboard" }, unitPriceSnapshot: 1490000, costPriceSnapshot: 950000, quantity: 1, lineTotal: 1490000 }],
      shippingAddressSnapshot: { recipientName: "Snapshot Buyer", phone: "+8801712345678", line1: "1 Test Road", area: "Dhanmondi", district: "Dhaka", division: "Dhaka", countryCode: "BD" },
      deliverySnapshot: { ruleName: "Default", scope: "default", locationCode: "DHAKA-DHANMONDI", locationLabel: "Dhanmondi, Dhaka", baseFee: 10000, weightFee: 0, freeDeliveryApplied: false, fee: 10000, etaMinDays: 2, etaMaxDays: 4 }, subtotal: 1490000, shippingTotal: 10000, discountTotal: 0, taxTotal: 0, grandTotal: 1500000,
      paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" },
    });
    await request(app).delete(`/api/v1/admin/products/${productId}`).set("Authorization", `Bearer ${token}`).expect(200);
    const storedProduct = await Product.findById(productId);
    expect(storedProduct?.deletedAt).toBeInstanceOf(Date);
    await request(app).get(`/api/v1/products/${slug}`).expect(404);
    const storedOrder = await Order.findById(order._id);
    expect(storedOrder?.items[0]).toMatchObject({ productNameSnapshot: "Orbit Mechanical Keyboard", unitPriceSnapshot: 1490000, costPriceSnapshot: 950000 });
    await request(app).post(`/api/v1/admin/products/${productId}/restore`).set("Authorization", `Bearer ${token}`).expect(200);
  });

  it("keeps demo seeding idempotent and never overwrites admin edits", async () => {
    const namespace = `test-${suffix}`;
    const firstRun = await seedDemoProducts({ namespace });
    expect(firstRun).toMatchObject({ createdProducts: 24, totalDefinitions: 24 });
    const demo = await Product.findOne({ seedKey: `${namespace}:nova-buds-pro` }).select("+seedKey");
    demo!.name = "Admin-edited Demo Buds";
    demo!.salePrice = 99900;
    await demo!.save();
    expect((await seedDemoProducts({ namespace })).createdProducts).toBe(0);
    const preserved = await Product.findOne({ seedKey: `${namespace}:nova-buds-pro` }).select("+seedKey");
    expect(preserved).toMatchObject({ name: "Admin-edited Demo Buds", salePrice: 99900 });
    const demoProductIds = await Product.find({ seedKey: { $regex: `^${namespace}:` } }).distinct("_id");
    expect(demoProductIds).toHaveLength(24);
    expect(await ProductVariant.countDocuments({ product: { $in: demoProductIds } })).toBeGreaterThan(0);
  });
});
