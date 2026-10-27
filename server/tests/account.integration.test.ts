import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import {
  AuthSession, Brand, Category, CustomerAddress, DeliveryLocation, Order, Payment, Product, ReturnRequest, Review, Shipment, User, Wishlist,
} from "../src/models/index.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("premium customer account ownership", () => {
  const suffix = randomUUID().slice(0, 8).toLowerCase();
  const app = createApp();
  const password = "AccountSecure123";
  let firstUser: InstanceType<typeof User>;
  let secondUser: InstanceType<typeof User>;
  let adminUser: InstanceType<typeof User>;
  let product: InstanceType<typeof Product>;
  let order: InstanceType<typeof Order>;
  let location: InstanceType<typeof DeliveryLocation>;
  let firstToken = "";
  let secondToken = "";
  let adminToken = "";
  let secondSessionId = "";

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5_000 });
    await Promise.all([User.init(), AuthSession.init(), CustomerAddress.init(), ReturnRequest.init(), Review.init(), Wishlist.init()]);
    const passwordHash = await hashPassword(password);
    const createdUsers = await User.create([
      { displayName: "Account One", email: `account-one-${suffix}@example.test`, passwordHash, role: "customer", passwordChangedAt: new Date() },
      { displayName: "Account Two", email: `account-two-${suffix}@example.test`, passwordHash, role: "customer", passwordChangedAt: new Date() },
      { displayName: "Returns Admin", email: `account-admin-${suffix}@example.test`, passwordHash, role: "order-manager", passwordChangedAt: new Date() },
    ]);
    firstUser = createdUsers[0]!; secondUser = createdUsers[1]!; adminUser = createdUsers[2]!;
    const category = await Category.create({ name: `Account Category ${suffix}`, slug: `account-category-${suffix}`, status: "active" });
    const brand = await Brand.create({ name: `Account Brand ${suffix}`, slug: `account-brand-${suffix}`, status: "active" });
    product = await Product.create({ name: "Snapshot Gadget", slug: `snapshot-gadget-${suffix}`, sku: `ACC-${suffix.toUpperCase()}`, brand: brand._id, category: category._id, basePrice: 120_000, salePrice: 110_000, costPrice: 80_000, stock: 10, status: "active" });
    location = await DeliveryLocation.create({ code: `ACC-${suffix.toUpperCase()}`, label: "Dhanmondi, Dhaka", division: "Dhaka", district: "Dhaka", area: "Dhanmondi", active: true });
    order = await Order.create({
      orderNumber: `ACC-${suffix.toUpperCase()}`, customer: firstUser._id,
      items: [{ product: product._id, productNameSnapshot: "Snapshot Gadget", skuSnapshot: product.sku, variantAttributesSnapshot: [{ name: "Color", value: "Charcoal" }], unitPriceSnapshot: 110_000, costPriceSnapshot: 80_000, quantity: 1, lineTotal: 110_000 }],
      shippingAddressSnapshot: { recipientName: "Account One", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Dhaka delivery", scope: "area", locationCode: location.code, locationLabel: location.label, baseFee: 6_000, weightFee: 0, freeDeliveryApplied: false, fee: 6_000, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: "cash-on-delivery", paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" }, paymentStatus: "unpaid",
      subtotal: 110_000, shippingTotal: 6_000, paymentCharge: 0, discountTotal: 0, taxTotal: 0, grandTotal: 116_000, status: "delivered",
    });
    await Payment.create({ order: order._id, amount: 116_000, method: "cash-on-delivery", mode: "not-applicable", verification: "unverified", status: "paid", paidAt: new Date() });
    await Shipment.create({ order: order._id, providerCodeSnapshot: "steadfast", providerNameSnapshot: "Steadfast", mode: "demo", idempotencyKey: `account-${suffix}`, creationState: "created", trackingNumber: `DEMO-${suffix}`, status: "delivered", history: [{ status: "shipment-created" }, { status: "in-transit" }, { status: "delivered" }] });

    const firstLogin = await request(app).post("/api/v1/auth/login").send({ email: firstUser.email, password }).expect(200);
    const secondLogin = await request(app).post("/api/v1/auth/login").send({ email: secondUser.email, password }).expect(200);
    const adminLogin = await request(app).post("/api/v1/auth/admin/login").send({ email: adminUser.email, password }).expect(200);
    firstToken = firstLogin.body.data.accessToken;
    secondToken = secondLogin.body.data.accessToken;
    adminToken = adminLogin.body.data.accessToken;
    secondSessionId = String((await AuthSession.findOne({ user: secondUser._id }).lean())!._id);
  });

  afterAll(async () => {
    const userIds = [firstUser._id, secondUser._id, adminUser._id];
    await Promise.all([
      AuthSession.deleteMany({ user: { $in: userIds } }), CustomerAddress.deleteMany({ customer: { $in: userIds } }),
      ReturnRequest.deleteMany({ customer: { $in: userIds } }), Review.deleteMany({ customer: { $in: userIds } }), Wishlist.deleteMany({ customer: { $in: userIds } }),
      Shipment.deleteMany({ order: order._id }), Payment.deleteMany({ order: order._id }), Order.deleteOne({ _id: order._id }), Product.deleteOne({ _id: product._id }),
      Category.deleteOne({ slug: `account-category-${suffix}` }), Brand.deleteOne({ slug: `account-brand-${suffix}` }), DeliveryLocation.deleteOne({ _id: location._id }),
      User.deleteMany({ _id: { $in: userIds } }),
    ]);
    await mongoose.disconnect();
  });

  it("requires a customer session and scopes order details to the owner", async () => {
    await request(app).get(`/api/v1/account/orders/${order.orderNumber}`).expect(401);
    const owned = await request(app).get(`/api/v1/account/orders/${order.orderNumber}`).set("Authorization", `Bearer ${firstToken}`).expect(200);
    expect(owned.body.data).toMatchObject({ orderNumber: order.orderNumber, payment: { status: "paid" }, shipment: { status: "delivered", demo: true } });
    expect(owned.body.data.items[0]).toMatchObject({ name: "Snapshot Gadget", attributes: [{ name: "Color", value: "Charcoal" }], quantity: 1, unitPrice: 110_000 });
    await request(app).get(`/api/v1/account/orders/${order.orderNumber}`).set("Authorization", `Bearer ${secondToken}`).expect(404);
  });

  it("isolates wishlist and saved address mutations", async () => {
    const saved = await request(app).put(`/api/v1/account/wishlist/${product._id}`).set("Authorization", `Bearer ${firstToken}`).expect(201);
    expect(saved.body.data).toHaveLength(1);
    expect((await request(app).get("/api/v1/account/wishlist").set("Authorization", `Bearer ${secondToken}`).expect(200)).body.data).toEqual([]);
    const address = await request(app).post("/api/v1/account/addresses").set("Authorization", `Bearer ${firstToken}`).send({ label: "Home", recipientName: "Account One", phone: "+8801712345678", locationId: String(location._id), line1: "House 1", isDefault: true }).expect(201);
    expect(address.body.data).toMatchObject({ label: "Home", isDefault: true, locationCode: location.code });
    await request(app).delete(`/api/v1/account/addresses/${address.body.data.id}`).set("Authorization", `Bearer ${secondToken}`).expect(404);
  });

  it("allows one verified review only for the delivered owner's purchase", async () => {
    const eligible = await request(app).get("/api/v1/account/reviews/eligible").set("Authorization", `Bearer ${firstToken}`).expect(200);
    expect(eligible.body.data[0]).toMatchObject({ productId: String(product._id), orderNumber: order.orderNumber });
    await request(app).post("/api/v1/account/reviews").set("Authorization", `Bearer ${secondToken}`).send({ productId: String(product._id), orderNumber: order.orderNumber, rating: 5, body: "Attempt from another customer.", imageIds: [] }).expect(403);
    const created = await request(app).post("/api/v1/account/reviews").set("Authorization", `Bearer ${firstToken}`).send({ productId: String(product._id), orderNumber: order.orderNumber, rating: 5, title: "Excellent", body: "Premium quality and reliable daily performance.", imageIds: [] }).expect(201);
    expect(created.body.data).toMatchObject({ status: "pending", verifiedPurchase: true });
    await request(app).post("/api/v1/account/reviews").set("Authorization", `Bearer ${firstToken}`).send({ productId: String(product._id), orderNumber: order.orderNumber, rating: 4, body: "Trying to submit the same review twice.", imageIds: [] }).expect(409);
  });

  it("creates one owned return snapshot and records admin review history", async () => {
    const itemId = String(order.items[0]!._id);
    const created = await request(app).post("/api/v1/account/returns").set("Authorization", `Bearer ${firstToken}`).send({ orderNumber: order.orderNumber, orderItemId: itemId, quantity: 1, reason: "defective", details: "The device stopped powering on after normal use.", imageIds: [] }).expect(201);
    const number = created.body.data.returnNumber as string;
    expect(created.body.data).toMatchObject({ status: "requested", item: { productName: "Snapshot Gadget", unitPrice: 110_000 } });
    await request(app).get(`/api/v1/account/returns/${number}`).set("Authorization", `Bearer ${secondToken}`).expect(404);
    await request(app).post("/api/v1/account/returns").set("Authorization", `Bearer ${firstToken}`).send({ orderNumber: order.orderNumber, orderItemId: itemId, quantity: 1, reason: "defective", details: "Duplicate return should not be created.", imageIds: [] }).expect(409);
    const reviewed = await request(app).patch(`/api/v1/admin/returns/${number}`).set("Authorization", `Bearer ${adminToken}`).send({ status: "under-review", note: "Support is checking the request." });
    expect(reviewed.status, JSON.stringify(reviewed.body)).toBe(200);
    expect(reviewed.body.data.history.at(-1)).toMatchObject({ status: "under-review", actorRole: "admin", note: "Support is checking the request." });
  });

  it("prevents customers from revoking another account's session", async () => {
    await request(app).delete(`/api/v1/account/security/sessions/${secondSessionId}`).set("Authorization", `Bearer ${firstToken}`).expect(404);
    const ownSessions = await request(app).get("/api/v1/account/security/sessions").set("Authorization", `Bearer ${secondToken}`).expect(200);
    expect(ownSessions.body.data).toHaveLength(1);
    expect(ownSessions.body.data[0]).toMatchObject({ id: secondSessionId, current: true });
    await request(app).delete(`/api/v1/account/security/sessions/${secondSessionId}`).set("Authorization", `Bearer ${secondToken}`).expect(409);
  });
});
