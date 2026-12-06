import { randomUUID } from "node:crypto";

import mongoose from "mongoose";
import request from "supertest";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { Brand, Category, CmsBlock, Coupon, InventoryMovement, MediaAsset, Order, Payment, Product, Shipment, SiteSettings, User } from "../src/models/index.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("persistent admin platform", () => {
  const suffix = randomUUID().slice(0, 8).toLowerCase();
  const app = createApp();
  const password = "AdminPlatformSecure123";
  let token = "";
  let customerId = "";
  let brandId = "";
  let orderNumber = "";
  let cancellationOrderNumber = "";
  let cancellationProductId = "";

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5_000 });
    await Promise.all([User.init(), Product.init(), Order.init(), Payment.init(), Shipment.init(), InventoryMovement.init(), Coupon.init(), MediaAsset.init(), CmsBlock.init(), SiteSettings.init()]);
    const passwordHash = await hashPassword(password);
    const admin = await User.create({ displayName: "Platform Admin", email: `platform-admin-${suffix}@example.test`, passwordHash, role: "super-admin", passwordChangedAt: new Date() });
    const customer = await User.create({ displayName: "Platform Customer", email: `platform-customer-${suffix}@example.test`, passwordHash, role: "customer", passwordChangedAt: new Date() });
    customerId = String(customer._id);
    const [brand, category] = await Promise.all([
      Brand.create({ name: `Platform Brand ${suffix}`, slug: `platform-brand-${suffix}`, status: "active" }),
      Category.create({ name: `Platform Category ${suffix}`, slug: `platform-category-${suffix}`, status: "active" }),
    ]);
    brandId = String(brand._id);
    const product = await Product.create({ name: "Platform Gadget", slug: `platform-gadget-${suffix}`, sku: `PLAT-${suffix.toUpperCase()}`, brand: brand._id, category: category._id, basePrice: 50_000, costPrice: 30_000, stock: 5, status: "active" });
    orderNumber = `PLAT-${suffix.toUpperCase()}`;
    await Order.create({
      orderNumber, customer: customer._id,
      items: [{ product: product._id, productNameSnapshot: product.name, skuSnapshot: product.sku, unitPriceSnapshot: 50_000, costPriceSnapshot: 30_000, quantity: 1, lineTotal: 50_000 }],
      shippingAddressSnapshot: { recipientName: customer.displayName, phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Dhaka", scope: "area", locationCode: "DHAKA", locationLabel: "Dhanmondi", baseFee: 6_000, weightFee: 0, freeDeliveryApplied: false, fee: 6_000, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: "cash-on-delivery", paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" }, paymentStatus: "unpaid",
      subtotal: 50_000, shippingTotal: 6_000, paymentCharge: 0, discountTotal: 0, taxTotal: 0, grandTotal: 56_000, status: "pending",
    });
    const cancellationProduct = await Product.create({ name: "Premium Wireless Headphones with a deliberately long invoice product name", slug: `cancel-gadget-${suffix}`, sku: `CANCEL-${suffix.toUpperCase()}`, brand: brand._id, category: category._id, basePrice: 80_000, costPrice: 45_000, stock: 4, warranty: { durationMonths: 12, terms: "Official service warranty" }, status: "active" });
    cancellationProductId = String(cancellationProduct._id);
    cancellationOrderNumber = `CANCEL-${suffix.toUpperCase()}`;
    await Order.create({
      orderNumber: cancellationOrderNumber, customer: customer._id,
      items: [{ product: cancellationProduct._id, productNameSnapshot: cancellationProduct.name, skuSnapshot: cancellationProduct.sku, variantAttributesSnapshot: [{ name: "Color", value: "Midnight Black" }, { name: "Storage", value: "512GB" }], warrantySnapshot: cancellationProduct.warranty, unitPriceSnapshot: 80_000, costPriceSnapshot: 45_000, quantity: 1, lineTotal: 80_000 }],
      shippingAddressSnapshot: { recipientName: "Customer With A Long Name", phone: "+8801712345678", line1: "Apartment 12B, A deliberately long road and building address", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Dhaka", scope: "area", locationCode: "DHAKA", locationLabel: "Dhanmondi", baseFee: 6_000, weightFee: 0, freeDeliveryApplied: false, fee: 6_000, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: "cash-on-delivery", paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" }, paymentStatus: "unpaid",
      subtotal: 80_000, shippingTotal: 6_000, paymentCharge: 0, discountTotal: 5_000, taxTotal: 0, grandTotal: 81_000, status: "confirmed", statusHistory: [{ status: "confirmed", actorRole: "system", note: "Order placed." }],
    });
    const login = await request(app).post("/api/v1/auth/admin/login").send({ email: admin.email, password }).expect(200);
    token = login.body.data.accessToken as string;
  });

  afterAll(async () => { await mongoose.disconnect(); });

  it("serves dashboard, search, and every primary operational list", async () => {
    const dashboard = await request(app).get("/api/v1/admin/platform/dashboard").set("Authorization", `Bearer ${token}`).expect(200);
    expect(dashboard.body.data).toMatchObject({ products: expect.any(Number), orders: expect.any(Number), customers: expect.any(Number) });
    const search = await request(app).get(`/api/v1/admin/platform/search?q=${suffix}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(search.body.data.products.length + search.body.data.orders.length + search.body.data.customers.length).toBeGreaterThan(0);
    for (const resource of ["orders", "customers", "payments", "coupons", "reviews", "homepage", "media"]) {
      const response = await request(app).get(`/api/v1/admin/platform/${resource}`).set("Authorization", `Bearer ${token}`).expect(200);
      expect(Array.isArray(response.body.data)).toBe(true);
      expect(response.body.meta.pagination).toMatchObject({ page: 1, limit: 20 });
    }
  });

  it("updates lifecycle state without mutating historical order snapshots", async () => {
    const before = (await Order.findOne({ orderNumber }).lean())!;
    await request(app).patch(`/api/v1/admin/platform/orders/${orderNumber}`).set("Authorization", `Bearer ${token}`).send({ status: "confirmed" }).expect(200);
    const after = (await Order.findOne({ orderNumber }).lean())!;
    expect(after.status).toBe("confirmed");
    expect(after.items).toEqual(before.items);
    expect(after.shippingAddressSnapshot).toEqual(before.shippingAddressSnapshot);
    expect(after.grandTotal).toBe(before.grandTotal);
    await request(app).patch(`/api/v1/admin/platform/orders/${orderNumber}`).set("Authorization", `Bearer ${token}`).send({ status: "delivered" }).expect(409);
  });

  it("serves a complete invoice-safe order workspace and server-side order filters", async () => {
    const detail = await request(app).get(`/api/v1/admin/platform/orders/${cancellationOrderNumber}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(detail.body.data).toMatchObject({
      invoiceNumber: `INV-${cancellationOrderNumber}`, orderNumber: cancellationOrderNumber, paymentStatus: "unpaid",
      customer: { phone: "+8801712345678" }, totals: { discount: 5_000, delivery: 6_000, grandTotal: 81_000 },
    });
    expect(detail.body.data.items[0]).toMatchObject({ sku: expect.stringContaining("CANCEL"), attributes: expect.arrayContaining([{ name: "Color", value: "Midnight Black" }]), warranty: { durationMonths: 12 } });
    const filtered = await request(app).get("/api/v1/admin/platform/orders").query({ q: "+8801712345678", paymentStatus: "unpaid", shipmentStatus: "unassigned", sort: "total-high" }).set("Authorization", `Bearer ${token}`).expect(200);
    expect(filtered.body.data.some((entry: { orderNumber: string }) => entry.orderNumber === cancellationOrderNumber)).toBe(true);
    expect(filtered.body.data[0]).toHaveProperty("shipmentStatus", "unassigned");
  });

  it("cancels an eligible COD order once, restores stock once, and preserves its invoice snapshots", async () => {
    const before = (await Order.findOne({ orderNumber: cancellationOrderNumber }).lean())!;
    await request(app).post(`/api/v1/admin/platform/orders/${cancellationOrderNumber}/cancel`).set("Authorization", `Bearer ${token}`).send({ reason: "Customer requested cancellation before shipment." }).expect(200);
    expect((await Product.findById(cancellationProductId).lean())?.stock).toBe(5);
    expect(await InventoryMovement.countDocuments({ reference: cancellationOrderNumber, reason: "return" })).toBe(1);
    const cancelled = (await Order.findOne({ orderNumber: cancellationOrderNumber }).lean())!;
    expect(cancelled.status).toBe("cancelled");
    expect(cancelled.paymentStatus).toBe("cancelled");
    expect(cancelled.items).toEqual(before.items);
    expect(cancelled.shippingAddressSnapshot).toEqual(before.shippingAddressSnapshot);
    expect(cancelled.grandTotal).toBe(before.grandTotal);

    await request(app).post(`/api/v1/admin/platform/orders/${cancellationOrderNumber}/cancel`).set("Authorization", `Bearer ${token}`).send({ reason: "Repeated Admin submission." }).expect(200);
    expect((await Product.findById(cancellationProductId).lean())?.stock).toBe(5);
    expect(await InventoryMovement.countDocuments({ reference: cancellationOrderNumber, reason: "return" })).toBe(1);
  });

  it("disables customers instead of deleting their order relationships", async () => {
    await request(app).patch(`/api/v1/admin/platform/customers/${customerId}`).set("Authorization", `Bearer ${token}`).send({ status: "disabled" }).expect(200);
    expect((await User.findById(customerId).lean())?.status).toBe("disabled");
    expect(await Order.exists({ orderNumber, customer: customerId })).toBeTruthy();
  });

  it("deactivates used coupons and protects referenced media", async () => {
    const couponResponse = await request(app).post("/api/v1/admin/platform/coupons").set("Authorization", `Bearer ${token}`).send({ code: `PHASE15-${suffix}`, discountType: "percent", value: 10, minimumSubtotal: 0, active: true }).expect(201);
    await Coupon.updateOne({ _id: couponResponse.body.data.id }, { $set: { usageCount: 1 } });
    const removed = await request(app).delete(`/api/v1/admin/platform/coupons/${couponResponse.body.data.id}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(removed.body.data.archived).toBe(true);
    expect((await Coupon.findById(couponResponse.body.data.id).lean())?.active).toBe(false);

    const asset = await MediaAsset.create({ kind: "image", storageProvider: "test", storageKey: `phase15/${suffix}.webp`, publicUrl: "https://example.test/phase15.webp", mimeType: "image/webp", sizeBytes: 1200, status: "ready" });
    const block = await CmsBlock.create({ kind: "banner", placement: "homepage", title: `Phase 15 ${suffix}`, media: asset._id, status: "draft" });
    await request(app).delete(`/api/v1/admin/platform/media/${asset._id}`).set("Authorization", `Bearer ${token}`).expect(409);
    await block.deleteOne();
    await request(app).delete(`/api/v1/admin/platform/media/${asset._id}`).set("Authorization", `Bearer ${token}`).expect(200);
  });

  it("persists theme and site settings through the centralized configuration model", async () => {
    const route = "/api/v1/admin/platform/settings";
    await request(app).patch(route).send({ siteName: "Unauthorized rename" }).expect(401);
    const updated = await request(app).patch(route).set("Authorization", `Bearer ${token}`).send({ siteName: "Premium Tech", supportEmail: null, defaultLocale: "bn" }).expect(200);
    expect(updated.body.data).toMatchObject({ siteName: "Premium Tech", supportEmail: null, defaultLocale: "bn" });
    const config = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(config.body.data.brand.name).toBe("Premium Tech");
    const invoice = await request(app).get(`/api/v1/admin/platform/orders/${cancellationOrderNumber}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(invoice.body.data.brand.name).toBe("Premium Tech");
    const themed = await request(app).patch("/api/v1/admin/platform/theme").set("Authorization", `Bearer ${token}`).send({ mode: "light", buttonStyle: "pill", radiusPx: 20, light: { primary: "#bd4d28" } }).expect(200);
    expect(themed.body.data.theme).toMatchObject({ mode: "light", buttonStyle: "pill", radiusPx: 20 });
  });

  it("publishes only valid, owner-configured footer contact details and supports clearing them", async () => {
    const route = "/api/v1/admin/platform/settings";
    const authorization = { Authorization: `Bearer ${token}` };
    await request(app).patch(route).send({ contactPhone: "01700000000" }).expect(401);
    await request(app).patch(route).set(authorization).send({ whatsappPhone: "https://example.test" }).expect(422);
    for (const facebook of ["javascript:alert(1)", "http://facebook.com/demo", "https://facebook.com.example.test/page", "https://evil.test@facebook.com/page"]) {
      await request(app).patch(route).set(authorization).send({ footer: { socialLinks: { facebook } } }).expect(422);
    }
    const updated = await request(app).patch(route).set(authorization).send({ contactPhone: "০১৭০০০০০০০০", whatsappPhone: "+880 (18) 0000-0000" }).expect(200);
    expect(updated.body.data).toMatchObject({ contactPhone: "+8801700000000", whatsappPhone: "+8801800000000" });
    const published = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(published.body.data.contact).toEqual({ phone: "+8801700000000", whatsappPhone: "+8801800000000" });
    await request(app).patch(route).set(authorization).send({
      supportEmail: "private@example.test",
      footer: { email: "shop@example.test", address: "Mirpur, Dhaka", details: "প্রতিদিন সকাল ১০টা থেকে খোলা।", socialLinks: { facebook: "https://www.facebook.com/example", instagram: "https://www.instagram.com/example/" } },
    }).expect(200);
    await request(app).patch(route).set(authorization).send({ footer: { socialLinks: { facebook: null } } }).expect(200);
    const footer = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(footer.body.data.footer).toEqual({ email: "shop@example.test", address: "Mirpur, Dhaka", details: "প্রতিদিন সকাল ১০টা থেকে খোলা।", socialLinks: { instagram: "https://www.instagram.com/example/" } });
    expect(JSON.stringify(footer.body.data)).not.toContain("private@example.test");
    await request(app).patch(route).set(authorization).send({ contactPhone: null, whatsappPhone: null }).expect(200);
    const cleared = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(cleared.body.data.contact).toEqual({ phone: null, whatsappPhone: null });
  });

  it("publishes only safe rebrandable storefront configuration with bilingual CMS content", async () => {
    const logo = await MediaAsset.create({ kind: "image", storageProvider: "test", storageKey: `phase16/logo-${suffix}.webp`, publicUrl: "https://example.test/logo.webp", mimeType: "image/webp", sizeBytes: 800, width: 240, height: 80, alt: "Phase 16 logo", status: "ready" });
    await request(app).patch("/api/v1/admin/platform/settings").set("Authorization", `Bearer ${token}`).send({ siteName: `Rebrand ${suffix}`, logo: String(logo._id), favicon: String(logo._id), defaultLocale: "bn" }).expect(200);
    await request(app).patch("/api/v1/admin/platform/theme").set("Authorization", `Bearer ${token}`).send({ mode: "system", fontKey: "bangla-friendly", dark: { background: "#121212", text: "#f5f5f5" } }).expect(200);
    const created = await request(app).post("/api/v1/admin/platform/homepage").set("Authorization", `Bearer ${token}`).send({
      kind: "homepage-section", placement: "homepage", sectionKey: `hero-${suffix}`, sectionType: "hero", media: String(logo._id), ctaHref: "/shop",
      translations: {
        en: { eyebrow: "New identity", title: "Designed for what is next", description: "Editable from Admin.", ctaLabel: "Shop now" },
        bn: { eyebrow: "নতুন পরিচয়", title: "আগামীর জন্য তৈরি", description: "অ্যাডমিন থেকে সম্পাদনাযোগ্য।", ctaLabel: "কিনুন" },
      },
      items: [], enabled: false, sortOrder: 3, status: "published",
    }).expect(201);

    const storefront = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(storefront.headers["cache-control"]).toBe("public, no-cache");
    expect(storefront.body.data.brand).toMatchObject({ name: `Rebrand ${suffix}`, defaultLocale: "bn", logo: { url: "https://example.test/logo.webp" } });
    expect(storefront.body.data.theme).toMatchObject({ mode: "system", fontKey: "bangla-friendly", dark: { background: "#121212" } });
    expect(storefront.body.data.homepage.sections).toEqual(expect.arrayContaining([expect.objectContaining({ id: created.body.data.id, key: `hero-${suffix}`, type: "hero", enabled: false, ctaHref: "/shop", content: { en: expect.objectContaining({ title: "Designed for what is next" }), bn: expect.objectContaining({ title: "আগামীর জন্য তৈরি" }) } })]));
    expect(storefront.body.data).not.toHaveProperty("checkout");
    expect(storefront.body.data.brand).not.toHaveProperty("supportEmail");
    await request(app).delete(`/api/v1/admin/platform/media/${logo._id}`).set("Authorization", `Bearer ${token}`).expect(409);
    await request(app).post("/api/v1/admin/platform/homepage").set("Authorization", `Bearer ${token}`).send({ kind: "homepage-section", placement: "homepage", sectionKey: `unsafe-${suffix}`, sectionType: "cta", ctaHref: "javascript:alert(1)", translations: { en: { title: "Unsafe", ctaLabel: "Open" }, bn: { title: "অনিরাপদ", ctaLabel: "খুলুন" } }, items: [], enabled: true, sortOrder: 4, status: "published" }).expect(422);
  });

  it("uploads optimized images, replaces them without breaking assignments, and safely deletes only unused media", async () => {
    const firstImage = await sharp({ create: { width: 720, height: 720, channels: 3, background: "#ef8b5d" } }).jpeg().toBuffer();
    const uploaded = await request(app).post("/api/v1/admin/platform/media/upload").set("Authorization", `Bearer ${token}`).field("purpose", "brand-logo").field("alt", "Phase 17 brand mark").attach("file", firstImage, { filename: "brand.jpg", contentType: "image/jpeg" }).expect(201);
    expect(uploaded.body.data).toMatchObject({ kind: "image", purpose: "brand-logo", status: "ready", storageProvider: "test", version: 1 });
    expect(uploaded.body.data.variants).toEqual(expect.arrayContaining([expect.objectContaining({ key: "thumbnail-webp", format: "webp" }), expect.objectContaining({ key: "thumbnail-avif", format: "avif" })]));
    const assetId = uploaded.body.data.id as string;
    await request(app).patch("/api/v1/admin/platform/settings").set("Authorization", `Bearer ${token}`).send({ logo: assetId }).expect(200);
    const config = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(config.body.data.brand.logo).toMatchObject({ id: assetId, url: uploaded.body.data.publicUrl, alt: "Phase 17 brand mark" });

    await request(app).post(`/api/v1/admin/platform/media/${assetId}/assign`).set("Authorization", `Bearer ${token}`).send({ targetType: "brand-logo", targetId: brandId }).expect(200);
    expect(String((await Brand.findById(brandId).lean())?.logo)).toBe(assetId);
    await request(app).delete(`/api/v1/admin/platform/media/${assetId}`).set("Authorization", `Bearer ${token}`).expect(409);

    const replacement = await sharp({ create: { width: 900, height: 500, channels: 3, background: "#242528" } }).png().toBuffer();
    const replaced = await request(app).post(`/api/v1/admin/platform/media/${assetId}/replace`).set("Authorization", `Bearer ${token}`).field("purpose", "brand-logo").field("alt", "Updated Phase 17 brand mark").attach("file", replacement, { filename: "brand-v2.png", contentType: "image/png" }).expect(200);
    expect(replaced.body.data).toMatchObject({ id: assetId, version: 2, alt: "Updated Phase 17 brand mark", status: "ready" });
    expect(replaced.body.data.previousVersions).toHaveLength(1);
    expect(String((await Brand.findById(brandId).lean())?.logo)).toBe(assetId);

    await request(app).patch("/api/v1/admin/platform/settings").set("Authorization", `Bearer ${token}`).send({ logo: null }).expect(200);
    const textLogoConfig = await request(app).get("/api/v1/storefront/config").expect(200);
    expect(textLogoConfig.body.data.brand).toMatchObject({ name: config.body.data.brand.name, logo: null });
    expect(await MediaAsset.exists({ _id: assetId })).not.toBeNull();

    const unused = await request(app).post("/api/v1/admin/platform/media/upload").set("Authorization", `Bearer ${token}`).field("purpose", "general").attach("file", firstImage, { filename: "unused.jpg", contentType: "image/jpeg" }).expect(201);
    await request(app).delete(`/api/v1/admin/platform/media/${unused.body.data.id}`).set("Authorization", `Bearer ${token}`).expect(200);
    expect(await MediaAsset.exists({ _id: unused.body.data.id })).toBeNull();

    await request(app).post("/api/v1/admin/platform/media/upload").set("Authorization", `Bearer ${token}`).field("purpose", "general").attach("file", Buffer.from("not-an-image"), { filename: "spoofed.png", contentType: "image/png" }).expect(422);
  });
});
