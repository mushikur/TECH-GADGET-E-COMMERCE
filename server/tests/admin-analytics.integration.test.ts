import { randomUUID } from "node:crypto";

import mongoose, { Types } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { Order, Product, User } from "../src/models/index.js";
import { analyticsPeriodWindow } from "../src/repositories/admin-platform.repository.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("admin sales and profit analytics", () => {
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const app = createApp();
  const password = "AnalyticsSecure123";
  let adminToken = "";
  let customerToken = "";

  const atHours = (date: Date, hours: number) => new Date(date.getTime() + hours * 60 * 60 * 1000);
  const makeOrder = (input: {
    key: string; placedAt: Date; product: Types.ObjectId; name: string; sku: string; unitPrice: number; costPrice: number; quantity?: number;
    discount?: number; delivery?: number; status?: string; paymentStatus?: string; paymentMethod?: "cash-on-delivery" | "bkash";
  }) => {
    const quantity = input.quantity ?? 1;
    const subtotal = input.unitPrice * quantity;
    const discount = input.discount ?? 0;
    const delivery = input.delivery ?? 0;
    return {
      orderNumber: `AN-${suffix}-${input.key}`,
      items: [{ product: input.product, productNameSnapshot: input.name, skuSnapshot: input.sku, unitPriceSnapshot: input.unitPrice, costPriceSnapshot: input.costPrice, quantity, lineTotal: subtotal }],
      shippingAddressSnapshot: { recipientName: "Analytics Customer", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Dhaka", scope: "area", locationCode: "DHAKA", locationLabel: "Dhanmondi", baseFee: delivery, weightFee: 0, freeDeliveryApplied: delivery === 0, fee: delivery, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: input.paymentMethod ?? "cash-on-delivery",
      paymentConfigurationSnapshot: { title: input.paymentMethod === "bkash" ? "bKash" : "Cash on Delivery", kind: input.paymentMethod === "bkash" ? "manual-wallet" : "cash-on-delivery", mode: input.paymentMethod === "bkash" ? "demo" : "not-applicable" },
      paymentStatus: input.paymentStatus ?? "unpaid", subtotal, shippingTotal: delivery, paymentCharge: 0, discountTotal: discount, taxTotal: 0,
      grandTotal: subtotal + delivery - discount, status: input.status ?? "confirmed", placedAt: input.placedAt,
    };
  };

  beforeAll(async () => {
    // Analytics totals include every order in the period, including orders from other suites.
    await mongoose.connect(uri!, { dbName: `commerce_analytics_test_${suffix.toLowerCase()}`, serverSelectionTimeoutMS: 5_000 });
    await Promise.all([User.init(), Product.init(), Order.init()]);
    const passwordHash = await hashPassword(password);
    const [admin, customer] = await Promise.all([
      User.create({ displayName: "Analytics Admin", email: `analytics-admin-${suffix}@example.test`, passwordHash, role: "super-admin", passwordChangedAt: new Date() }),
      User.create({ displayName: "Analytics Customer", email: `analytics-customer-${suffix}@example.test`, passwordHash, role: "customer", passwordChangedAt: new Date() }),
    ]);
    const productA = await Product.create({ name: "Snapshot Headphones", slug: `snapshot-headphones-${suffix.toLowerCase()}`, sku: `SNAP-${suffix}`, brand: new Types.ObjectId(), category: new Types.ObjectId(), basePrice: 50_000, costPrice: 20_000, stock: 10, status: "active" });
    const productB = new Types.ObjectId(); const productC = new Types.ObjectId(); const window = analyticsPeriodWindow(7);

    await Order.insertMany([
      { ...makeOrder({ key: "PAID", placedAt: atHours(window.current.start, 3), product: productA._id, name: "Snapshot Headphones", sku: `SNAP-${suffix}`, unitPrice: 50_000, costPrice: 20_000, quantity: 2, discount: 10_000, delivery: 5_000, status: "delivered", paymentStatus: "paid" }), customer: customer._id },
      { ...makeOrder({ key: "COD", placedAt: atHours(window.current.start, 27), product: productB, name: "COD Gadget", sku: `COD-${suffix}`, unitPrice: 50_000, costPrice: 30_000, delivery: 6_000 }), customer: customer._id },
      { ...makeOrder({ key: "MANUAL", placedAt: atHours(window.current.start, 51), product: productC, name: "Pending Manual Gadget", sku: `MAN-${suffix}`, unitPrice: 20_000, costPrice: 15_000, status: "pending", paymentStatus: "pending", paymentMethod: "bkash" }), customer: customer._id },
      { ...makeOrder({ key: "CANCEL", placedAt: atHours(window.current.start, 75), product: productB, name: "Cancelled Gadget", sku: `CAN-${suffix}`, unitPrice: 70_000, costPrice: 40_000, delivery: 4_000, status: "cancelled", paymentStatus: "cancelled" }), customer: customer._id },
      { ...makeOrder({ key: "REFUND", placedAt: atHours(window.current.start, 99), product: productB, name: "Refunded Gadget", sku: `REF-${suffix}`, unitPrice: 80_000, costPrice: 40_000, delivery: 5_000, status: "refunded", paymentStatus: "refunded" }), customer: customer._id },
      { ...makeOrder({ key: "PREVIOUS", placedAt: atHours(window.previous.start, 3), product: productB, name: "Previous Gadget", sku: `PRE-${suffix}`, unitPrice: 40_000, costPrice: 10_000, delivery: 5_000, status: "delivered", paymentStatus: "paid" }), customer: customer._id },
      { ...makeOrder({ key: "OLD", placedAt: new Date(window.previous.start.getTime() - 1), product: productB, name: "Old Gadget", sku: `OLD-${suffix}`, unitPrice: 99_000, costPrice: 1_000, status: "delivered", paymentStatus: "paid" }), customer: customer._id },
    ]);
    await Product.updateOne({ _id: productA._id }, { $set: { costPrice: 99_900 } });

    const adminLogin = await request(app).post("/api/v1/auth/admin/login").send({ email: admin.email, password }).expect(200);
    adminToken = adminLogin.body.data.accessToken as string;
    const customerLogin = await request(app).post("/api/v1/auth/login").send({ email: customer.email, password }).expect(200);
    customerToken = customerLogin.body.data.accessToken as string;
  });

  afterAll(async () => { await mongoose.disconnect(); });

  it("calculates known sales, cost, profit, refunds, and comparison values on the server", async () => {
    const response = await request(app).get("/api/v1/admin/platform/analytics?days=7").set("Authorization", `Bearer ${adminToken}`).expect(200);
    expect(response.body.data.period).toMatchObject({ days: 7, timezone: "Asia/Dhaka" });
    expect(response.body.data.daily).toHaveLength(7);
    expect(response.body.data.metrics).toEqual({
      totalSales: 171_000, paidRevenue: 95_000, orders: 3, productsSold: 4, averageOrderValue: 57_000,
      deliveryRevenue: 11_000, discounts: 10_000, cancelledOrders: 1, refundedAmount: 85_000,
      grossSales: 170_000, productCost: 85_000, grossProfit: 75_000, profitMargin: 46.88,
    });
    expect(response.body.data.comparison.previous).toMatchObject({ totalSales: 45_000, paidRevenue: 45_000, orders: 1, productCost: 10_000, grossProfit: 30_000 });
    expect(response.body.data.topProducts.bestSelling[0]).toMatchObject({ name: "Snapshot Headphones", quantity: 2, revenue: 90_000, profit: 50_000 });
    expect(response.body.data.topProducts.highestRevenue[0].name).toBe("Snapshot Headphones");
    expect(response.body.data.topProducts.highestProfit[0].name).toBe("Snapshot Headphones");
  });

  it("uses calendar-day definitions, validates the allowed periods, and returns zero-filled days", async () => {
    const response = await request(app).get("/api/v1/admin/platform/analytics?days=3").set("Authorization", `Bearer ${adminToken}`).expect(200);
    expect(response.body.data.period.days).toBe(3);
    expect(response.body.data.daily).toHaveLength(3);
    expect(response.body.data.daily.every((entry: { date: string }) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date))).toBe(true);
    await request(app).get("/api/v1/admin/platform/analytics?days=5").set("Authorization", `Bearer ${adminToken}`).expect(422);
  });

  it("is admin-only", async () => {
    await request(app).get("/api/v1/admin/platform/analytics").expect(401);
    await request(app).get("/api/v1/admin/platform/analytics").set("Authorization", `Bearer ${customerToken}`).expect(403);
  });
});
