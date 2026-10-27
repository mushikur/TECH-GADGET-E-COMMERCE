import { createHmac, randomUUID } from "node:crypto";
import mongoose, { Types } from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Order } from "../src/models/commerce.js";
import { CourierProvider, CourierWebhookEvent, Shipment } from "../src/models/fulfillment.js";
import { trackOrder } from "../src/services/cart.service.js";
import {
  cancelCourierShipment, createCourierShipment, getCourierConfigurations, processCourierWebhook,
  updateCourierConfiguration, updateDemoCourierStatus,
} from "../src/services/courier.service.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("courier integration architecture", () => {
  const suffix = randomUUID().slice(0, 8).toUpperCase();
  const orders: Types.ObjectId[] = [];

  async function createOrder(index: number) {
    const amount = 95_000 + index;
    const order = await Order.create({
      orderNumber: `CUR-${suffix}-${index}`,
      items: [{ product: new Types.ObjectId(), productNameSnapshot: "Courier Test Gadget", skuSnapshot: `CUR-${suffix}-${index}`, unitPriceSnapshot: amount, costPriceSnapshot: 50_000, quantity: 1, lineTotal: amount }],
      shippingAddressSnapshot: { recipientName: "Courier Tester", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Test delivery", scope: "default", locationCode: `LOC-${suffix}`, locationLabel: "Dhanmondi, Dhaka", totalWeightGrams: 450, baseFee: 0, weightFee: 0, freeDeliveryApplied: true, fee: 0, etaMinDays: 1, etaMaxDays: 2 },
      paymentMethodSnapshot: "cash-on-delivery", paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" }, paymentStatus: "unpaid",
      subtotal: amount, shippingTotal: 0, paymentCharge: 0, discountTotal: 0, taxTotal: 0, grandTotal: amount, status: "confirmed",
    });
    orders.push(order._id);
    return order;
  }

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5_000 });
    await Promise.all([Order.init(), CourierProvider.init(), Shipment.init(), CourierWebhookEvent.init()]);
  });

  afterAll(async () => {
    const shipmentIds = await Shipment.find({ order: { $in: orders } }).distinct("_id");
    await Promise.all([
      CourierWebhookEvent.deleteMany({ shipment: { $in: shipmentIds } }),
      Shipment.deleteMany({ order: { $in: orders } }), Order.deleteMany({ _id: { $in: orders } }),
      CourierProvider.deleteMany({ code: { $in: ["steadfast", "pathao", "redx", "other"] } }),
    ]);
    await mongoose.disconnect();
  });

  it("stores write-only encrypted credentials and never returns secret material", async () => {
    await getCourierConfigurations();
    await updateCourierConfiguration("steadfast", { name: "Steadfast", enabled: true, environment: "demo", credentials: { apiKey: `key-${suffix}`, secretKey: `secret-${suffix}`, merchantId: "merchant-1", storeId: "store-1" } });
    const stored = await CourierProvider.findOne({ code: "steadfast" }).select("+encryptedCredentials +credentialIv +credentialTag").lean();
    expect(stored?.credentialsConfigured).toBe(true);
    expect(stored?.encryptedCredentials).toBeTruthy();
    expect(stored?.encryptedCredentials).not.toContain(`secret-${suffix}`);
    const publicRecord = (await getCourierConfigurations()).find((item) => item.code === "steadfast");
    expect(publicRecord).toMatchObject({ credentialsConfigured: true, environment: "demo" });
    expect(JSON.stringify(publicRecord)).not.toContain(`secret-${suffix}`);
  });

  it("creates one persistent demo shipment and deduplicates clicks, retries, and changed request keys", async () => {
    const order = await createOrder(1);
    const first = await createCourierShipment(order.orderNumber, { provider: "steadfast", idempotencyKey: `courier_${suffix}_first` });
    expect(first).toMatchObject({ duplicate: false, shipment: { demo: true, status: "shipment-created", creationState: "created" } });
    expect(first.shipment.trackingNumber).toMatch(/^DEMO-STEADFAST-/);
    const retry = await createCourierShipment(order.orderNumber, { provider: "steadfast", idempotencyKey: `courier_${suffix}_first` });
    const doubleClick = await createCourierShipment(order.orderNumber, { provider: "steadfast", idempotencyKey: `courier_${suffix}_second` });
    expect(retry).toMatchObject({ duplicate: true, shipment: { id: first.shipment.id } });
    expect(doubleClick).toMatchObject({ duplicate: true, shipment: { id: first.shipment.id } });
    expect(await Shipment.countDocuments({ order: order._id })).toBe(1);
  });

  it("persists normalized timeline history and updates the order/customer tracking view", async () => {
    const order = await createOrder(2);
    const created = await createCourierShipment(order.orderNumber, { provider: "steadfast", idempotencyKey: `courier_${suffix}_timeline` });
    const pickedUp = await updateDemoCourierStatus(created.shipment.id, { status: "picked-up", note: "Collected from demo store." });
    const delivered = await updateDemoCourierStatus(created.shipment.id, { status: "delivered" });
    expect(pickedUp.history.at(-1)).toMatchObject({ status: "picked-up", note: "Collected from demo store." });
    expect(delivered.history.map((event) => event.status)).toEqual(["pending", "shipment-created", "picked-up", "delivered"]);
    expect((await Order.findById(order._id).lean())?.status).toBe("delivered");
    const customer = await trackOrder(order.orderNumber, "+8801712345678");
    expect(customer.shipment).toMatchObject({ courier: "Steadfast", demo: true, status: "delivered" });
    expect(customer.shipment.timeline).toHaveLength(4);
  });

  it("makes demo cancellation idempotent", async () => {
    const order = await createOrder(3);
    const created = await createCourierShipment(order.orderNumber, { provider: "steadfast", idempotencyKey: `courier_${suffix}_cancel` });
    const first = await cancelCourierShipment(created.shipment.id);
    const second = await cancelCourierShipment(created.shipment.id);
    expect(first).toMatchObject({ duplicate: false, shipment: { status: "cancelled" } });
    expect(second).toMatchObject({ duplicate: true, shipment: { status: "cancelled" } });
    expect((await Order.findById(order._id).lean())?.status).toBe("cancelled");
  });

  it("fails closed in live mode without presenting a demo result or retrying a failed booking", async () => {
    await updateCourierConfiguration("redx", { name: "RedX", enabled: true, environment: "live", baseUrl: "https://openapi.redx.com.bd", credentials: { apiKey: `token-${suffix}` } });
    const order = await createOrder(4);
    await expect(createCourierShipment(order.orderNumber, { provider: "redx", idempotencyKey: `courier_${suffix}_live` })).rejects.toMatchObject({ code: "LIVE_COURIER_ADAPTER_UNVERIFIED" });
    const stored = await Shipment.findOne({ order: order._id }).lean();
    expect(stored).toMatchObject({ mode: "live", creationState: "failed", status: "failed" });
    expect(stored?.trackingNumber).toBeFalsy();
    const retry = await createCourierShipment(order.orderNumber, { provider: "redx", idempotencyKey: `courier_${suffix}_live_retry` });
    expect(retry).toMatchObject({ duplicate: true, shipment: { mode: "live", status: "failed" } });
  });

  it("deduplicates signed generic webhook retries and rejects replay payload changes", async () => {
    const webhookSecret = `webhook-${suffix}-secret-material`;
    await updateCourierConfiguration("other", { name: "Verified custom courier", enabled: true, environment: "live", baseUrl: "https://courier.example.test", credentials: { apiKey: "test", webhookSecret } });
    const order = await createOrder(5);
    const configuration = await CourierProvider.findOne({ code: "other" });
    if (!configuration) throw new Error("Test courier configuration was not created.");
    const trackingNumber = `TRK-${suffix}`;
    await Shipment.create({ order: order._id, courierProvider: configuration._id, providerCodeSnapshot: "other", providerNameSnapshot: "Verified custom courier", mode: "live", idempotencyKey: `courier_${suffix}_webhook`, creationState: "created", consignmentId: `CON-${suffix}`, trackingNumber, status: "shipment-created", providerStatus: "created", history: [{ status: "shipment-created", providerStatus: "created" }] });
    const body = { trackingNumber, status: "in-transit" as const, providerStatus: "moving", occurredAt: new Date().toISOString() };
    const raw = Buffer.from(JSON.stringify(body));
    const signature = createHmac("sha256", webhookSecret).update(raw).digest("hex");
    const eventId = `event-${suffix}`;
    const first = await processCourierWebhook("other", eventId, signature, raw, body);
    const duplicate = await processCourierWebhook("other", eventId, signature, raw, body);
    expect(first).toMatchObject({ duplicate: false, shipment: { status: "in-transit" } });
    expect(duplicate).toEqual({ duplicate: true, status: "processed" });
    const changedBody = { ...body, providerStatus: "changed" };
    const changedRaw = Buffer.from(JSON.stringify(changedBody));
    const changedSignature = createHmac("sha256", webhookSecret).update(changedRaw).digest("hex");
    await expect(processCourierWebhook("other", eventId, changedSignature, changedRaw, changedBody)).rejects.toMatchObject({ code: "WEBHOOK_REPLAY_MISMATCH" });
    expect(await CourierWebhookEvent.countDocuments({ provider: "other", eventId })).toBe(1);
  });
});

