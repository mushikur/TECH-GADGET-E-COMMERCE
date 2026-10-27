import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { Order, Payment, PaymentAttempt, PaymentProviderConfiguration, PaymentWebhookEvent, SiteSettings } from "../src/models/index.js";
import { replaceProviderCredentials } from "../src/services/payment-credentials.service.js";
import { hashCartToken } from "../src/services/cart.service.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("secure payment architecture", () => {
  const app = createApp();
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const createdOrders: Types.ObjectId[] = [];

  async function createOrder(provider: "cash-on-delivery" | "bkash" | "other-gateway", mode: "demo" | "live" | "not-applicable", amount = 100_000) {
    const token = randomBytes(32).toString("base64url");
    const order = await Order.create({
      orderNumber: `PAY-${suffix}-${createdOrders.length + 1}`,
      items: [{ product: new Types.ObjectId(), productNameSnapshot: "Payment Test Gadget", skuSnapshot: `PAY-${suffix}-${createdOrders.length + 1}`, unitPriceSnapshot: amount, costPriceSnapshot: 50_000, quantity: 1, lineTotal: amount }],
      shippingAddressSnapshot: { recipientName: "Payment Tester", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Test", scope: "default", locationCode: `LOC-${suffix}`, locationLabel: "Test location", baseFee: 0, weightFee: 0, freeDeliveryApplied: true, fee: 0, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: provider,
      paymentConfigurationSnapshot: { title: provider, kind: provider === "cash-on-delivery" ? "cash-on-delivery" : "gateway", mode },
      paymentStatus: provider === "cash-on-delivery" ? "unpaid" : "pending",
      subtotal: amount, shippingTotal: 0, paymentCharge: 0, discountTotal: 0, taxTotal: 0, grandTotal: amount,
      confirmationTokenHash: hashCartToken(token), status: provider === "cash-on-delivery" ? "confirmed" : "pending",
    });
    createdOrders.push(order._id);
    const payment = await Payment.create({ order: order._id, amount, method: provider === "cash-on-delivery" ? "cash-on-delivery" : "gateway", ...(provider !== "cash-on-delivery" ? { provider } : {}), mode, status: "pending", verification: "unverified" });
    return { order, payment, token };
  }

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5_000 });
    await Promise.all([Order.init(), Payment.init(), PaymentAttempt.init(), PaymentProviderConfiguration.init(), PaymentWebhookEvent.init(), SiteSettings.init()]);
    await SiteSettings.findOneAndUpdate({ key: "main" }, { $set: { siteName: "Payment Test", checkout: { guestCheckoutEnabled: true, paymentMethods: [
      { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0, mode: "not-applicable", minimumAmount: 0 },
      { code: "bkash", label: "bKash Demo", kind: "manual-wallet", active: true, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
      { code: "other-gateway", label: "Signed Gateway", kind: "gateway", active: true, feeType: "fixed", feeValue: 0, mode: "live", minimumAmount: 0 },
    ] } } }, { upsert: true, runValidators: true });
  });

  afterAll(async () => {
    const payments = await Payment.find({ order: { $in: createdOrders } }).select("_id").lean();
    await Promise.all([
      PaymentWebhookEvent.deleteMany({ attempt: { $in: await PaymentAttempt.find({ order: { $in: createdOrders } }).distinct("_id") } }),
      PaymentAttempt.deleteMany({ order: { $in: createdOrders } }), Payment.deleteMany({ _id: { $in: payments.map((item) => item._id) } }), Order.deleteMany({ _id: { $in: createdOrders } }),
      PaymentProviderConfiguration.deleteOne({ provider: "other-gateway" }),
    ]);
    await mongoose.disconnect();
  });

  it("records successful demo payment without presenting it as live verification and deduplicates callbacks", async () => {
    const { order, token } = await createOrder("bkash", "demo");
    const initiated = await request(app).post(`/api/v1/payments/${order.orderNumber}/initiate`).send({ confirmationToken: token, idempotencyKey: `init_${suffix}_success` }).expect(201);
    expect(initiated.body.data).toMatchObject({ requiresPayment: true, payment: { provider: "bkash", mode: "demo", demo: true, status: "initiated" }, action: { type: "demo" } });
    const attemptToken = initiated.body.data.action.attemptToken as string;
    const completed = await request(app).post("/api/v1/payments/demo/complete").send({ attemptToken, outcome: "success" }).expect(200);
    expect(completed.body.data).toMatchObject({ duplicate: false, payment: { status: "paid", verification: "demo-simulated" } });
    expect((await request(app).post("/api/v1/payments/demo/complete").send({ attemptToken, outcome: "success" }).expect(200)).body.data.duplicate).toBe(true);
    const [savedPayment, savedOrder] = await Promise.all([Payment.findOne({ order: order._id }).lean(), Order.findById(order._id).lean()]);
    expect(savedPayment).toMatchObject({ status: "paid", verification: "demo-simulated" });
    expect(savedOrder).toMatchObject({ status: "confirmed", paymentStatus: "paid" });
  });

  it.each(["failed", "cancelled"] as const)("records a %s demo result without confirming payment", async (outcome) => {
    const { order, token } = await createOrder("bkash", "demo");
    const initiated = await request(app).post(`/api/v1/payments/${order.orderNumber}/initiate`).send({ confirmationToken: token, idempotencyKey: `init_${suffix}_${outcome}` }).expect(201);
    const result = await request(app).post("/api/v1/payments/demo/complete").send({ attemptToken: initiated.body.data.action.attemptToken, outcome }).expect(200);
    expect(result.body.data.payment).toMatchObject({ status: outcome, verification: "unverified" });
    expect((await Order.findById(order._id).lean())?.paymentStatus).toBe(outcome);
  });

  it("rejects invalid orders and tampered demo tokens, while COD requires no gateway session", async () => {
    await request(app).post("/api/v1/payments/PAY-NOT-FOUND/initiate").send({ confirmationToken: randomBytes(32).toString("hex"), idempotencyKey: `init_${suffix}_missing` }).expect(404);
    const demo = await createOrder("bkash", "demo");
    const initiated = await request(app).post(`/api/v1/payments/${demo.order.orderNumber}/initiate`).send({ confirmationToken: demo.token, idempotencyKey: `init_${suffix}_tamper` }).expect(201);
    await request(app).post("/api/v1/payments/demo/complete").send({ attemptToken: `${initiated.body.data.action.attemptToken}x`, outcome: "success" }).expect(401);
    const cod = await createOrder("cash-on-delivery", "not-applicable");
    expect((await request(app).post(`/api/v1/payments/${cod.order.orderNumber}/initiate`).send({ confirmationToken: cod.token, idempotencyKey: `init_${suffix}_cod` }).expect(201)).body.data.requiresPayment).toBe(false);
  });

  it("verifies signed live webhooks, rejects amount/order mismatches, and blocks event replay changes", async () => {
    const secret = `webhook-${randomBytes(24).toString("hex")}`;
    await replaceProviderCredentials("other-gateway", { webhookSecret: secret });
    const { order, payment } = await createOrder("other-gateway", "live", 125_000);
    const attempt = await PaymentAttempt.create({ payment: payment._id, order: order._id, provider: "other-gateway", mode: "live", attemptId: `pay_${randomBytes(16).toString("hex")}`, idempotencyKey: `live_${suffix}`, amount: 125_000, currency: "BDT", callbackNonceHash: createHash("sha256").update("unused").digest("hex"), expiresAt: new Date(Date.now() + 60_000) });
    const sendWebhook = (eventId: string, body: Record<string, unknown>) => {
      const raw = JSON.stringify(body);
      return request(app).post("/api/v1/payments/webhooks/other-gateway").set("Content-Type", "application/json").set("x-payment-event-id", eventId).set("x-payment-signature", createHmac("sha256", secret).update(raw).digest("hex")).send(raw);
    };
    const base = { attemptId: attempt.attemptId, orderNumber: order.orderNumber, amount: 125_000, currency: "BDT", transactionId: `TX-${suffix}`, status: "paid" };
    expect((await sendWebhook(`evt-${suffix}-amount`, { ...base, amount: 124_999 }).expect(422)).body.error.code).toBe("PAYMENT_AMOUNT_MISMATCH");
    expect((await sendWebhook(`evt-${suffix}-amount`, base).expect(409)).body.error.code).toBe("WEBHOOK_REPLAY_MISMATCH");
    expect((await sendWebhook(`evt-${suffix}-order`, { ...base, orderNumber: `PAY-${suffix}-999` }).expect(422)).body.error.code).toBe("PAYMENT_ORDER_MISMATCH");
    const success = await sendWebhook(`evt-${suffix}-ok`, base).expect(200);
    expect(success.body.data.payment).toMatchObject({ status: "paid", verification: "live-verified", transactionId: `TX-${suffix}` });
    expect((await sendWebhook(`evt-${suffix}-ok`, base).expect(200)).body.data.duplicate).toBe(true);
    expect((await sendWebhook(`evt-${suffix}-ok`, { ...base, transactionId: `TX-CHANGED-${suffix}` }).expect(409)).body.error.code).toBe("WEBHOOK_REPLAY_MISMATCH");
  });
});
