import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import {
  Brand, Cart, Category, Coupon, DeliveryLocation, DeliveryRule, DeliveryZone, InventoryMovement, Order, Payment, Product,
  ProductVariant, SiteSettings, User,
} from "../src/models/index.js";
import { hashPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
}
const integration = uri ? describe : describe.skip;

integration("cart and one-page checkout", () => {
  const suffix = randomUUID().slice(0, 8);
  const app = createApp();
  const guest = request.agent(app);
  let simpleId = "";
  let variantProductId = "";
  let variantId = "";
  let locationId = "";
  let outsideLocationId = "";
  let zoneLocationId = "";
  let freeLocationId = "";

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5_000 });
    await Promise.all([Cart.init(), Product.init(), ProductVariant.init(), Coupon.init(), DeliveryZone.init(), DeliveryLocation.init(), DeliveryRule.init(), Order.init(), Payment.init(), InventoryMovement.init(), SiteSettings.init(), User.init()]);
    const [brand, category] = await Promise.all([
      Brand.create({ name: "Checkout Brand", slug: `checkout-brand-${suffix}` }),
      Category.create({ name: "Checkout Audio", slug: `checkout-audio-${suffix}` }),
    ]);
    const simple = await Product.create({ name: "Pulse Charger", slug: `pulse-charger-${suffix}`, sku: `PULSE-${suffix}`, brand: brand._id, category: category._id, basePrice: 100_000, salePrice: 90_000, costPrice: 50_000, stock: 8, weightGrams: 300, status: "active" });
    const variantProduct = await Product.create({ name: "Orbit Keyboard", slug: `orbit-keyboard-${suffix}`, sku: `ORBIT-${suffix}`, brand: brand._id, category: category._id, basePrice: 200_000, costPrice: 120_000, stock: 0, hasVariants: true, status: "active" });
    const variant = await ProductVariant.create({ product: variantProduct._id, attributes: [{ name: "Color", value: "Graphite" }, { name: "Layout", value: "US" }], sku: `ORBIT-GR-${suffix}`, price: 220_000, salePrice: 200_000, costPrice: 120_000, stock: 3, weightGrams: 800, status: "active" });
    simpleId = String(simple._id);
    variantProductId = String(variantProduct._id);
    variantId = String(variant._id);
    const location = await DeliveryLocation.create({ code: `DHAKA-${suffix.toUpperCase()}`, label: "Dhanmondi, Dhaka", division: "Dhaka", district: "Dhaka", area: "Dhanmondi", active: true });
    locationId = String(location._id);
    const customZone = await DeliveryZone.create({ name: `Nearby Dhaka ${suffix}`, code: `NEAR-${suffix.toUpperCase()}`, active: true });
    const [outsideLocation, zoneLocation, freeLocation] = await Promise.all([
      DeliveryLocation.create({ code: `CTG-${suffix.toUpperCase()}`, label: "Chattogram City", division: "Chattogram", district: "Chattogram", area: "Panchlaish", active: true }),
      DeliveryLocation.create({ code: `SAVAR-${suffix.toUpperCase()}`, label: "Savar, Dhaka", division: "Dhaka", district: "Dhaka", area: "Savar", zone: customZone._id, active: true }),
      DeliveryLocation.create({ code: `GULSHAN-${suffix.toUpperCase()}`, label: "Gulshan, Dhaka", division: "Dhaka", district: "Dhaka", area: "Gulshan", active: true }),
    ]);
    outsideLocationId = String(outsideLocation._id); zoneLocationId = String(zoneLocation._id); freeLocationId = String(freeLocation._id);
    await DeliveryLocation.create({ code: `DUP-SAVAR-${suffix.toUpperCase()}`, label: "Savar secondary listing", division: "Dhaka", district: "Dhaka", area: "Savar", active: true });
    const defaultRule = await DeliveryRule.findOne({ scope: "default" });
    if (defaultRule) { defaultRule.set({ fee: 8_000, etaMinDays: 3, etaMaxDays: 5, active: true }); await defaultRule.save(); }
    else await DeliveryRule.create({ scope: "default", fee: 8_000, etaMinDays: 3, etaMaxDays: 5, active: true });
    await DeliveryRule.create({ name: "Dhanmondi weighted", scope: "area", division: "Dhaka", district: "Dhaka", area: "Dhanmondi", fee: 4_000, freeAbove: 1_000_000, weightBrackets: [{ minWeightGrams: 0, maxWeightGrams: 1000, additionalFee: 0 }, { minWeightGrams: 1001, maxWeightGrams: 5000, additionalFee: 2_000 }], etaMinDays: 1, etaMaxDays: 2, active: true });
    await DeliveryRule.create({ name: "Nearby Dhaka", scope: "zone", zone: customZone._id, fee: 7_000, weightBrackets: [{ minWeightGrams: 0, maxWeightGrams: 5000, additionalFee: 3_000 }], etaMinDays: 2, etaMaxDays: 3, active: true });
    await DeliveryRule.create({ name: "Gulshan free threshold", scope: "area", division: "Dhaka", district: "Dhaka", area: "Gulshan", fee: 5_000, freeAbove: 400_000, etaMinDays: 1, etaMaxDays: 2, active: true });
    await Coupon.create({ code: `SAVE10-${suffix.toUpperCase()}`, discountType: "percent", value: 10, minimumSubtotal: 100_000, usageLimit: 5, active: true });
    await SiteSettings.findOneAndUpdate(
      { key: "main" },
      { $set: { siteName: "Checkout Test", checkout: { guestCheckoutEnabled: true, paymentMethods: [{ code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0 }] } } },
      { upsert: true, runValidators: true },
    );
  });

  afterAll(async () => { await mongoose.disconnect(); });

  it("adds, updates, removes and validates product variants and stock", async () => {
    const initial = await guest.get("/api/v1/cart").expect(200);
    expect(initial.body.data.items).toEqual([]);
    const added = await guest.post("/api/v1/cart/items").send({ productId: simpleId, quantity: 2 }).expect(201);
    expect(added.body.data).toMatchObject({ itemCount: 2, subtotal: 180_000, valid: true });
    const simpleItemId = added.body.data.items[0].id as string;
    const updated = await guest.patch(`/api/v1/cart/items/${simpleItemId}`).send({ quantity: 3 }).expect(200);
    expect(updated.body.data).toMatchObject({ itemCount: 3, subtotal: 270_000 });

    expect((await guest.post("/api/v1/cart/items").send({ productId: variantProductId, quantity: 1 }).expect(422)).body.error.code).toBe("VARIANT_REQUIRED");
    const withVariant = await guest.post("/api/v1/cart/items").send({ productId: variantProductId, variantId, quantity: 1 }).expect(201);
    expect(withVariant.body.data.items.find((item: { variantId?: string }) => item.variantId === variantId)).toMatchObject({ sku: `ORBIT-GR-${suffix.toUpperCase()}`, availableStock: 3 });
    expect((await guest.post("/api/v1/cart/items").send({ productId: variantProductId, variantId, quantity: 3 }).expect(409)).body.error.code).toBe("INSUFFICIENT_STOCK");
  });

  it("applies a valid coupon and calculates location-aware totals only on the backend", async () => {
    const coupon = await guest.put("/api/v1/cart/coupon").send({ code: `save10-${suffix}` }).expect(200);
    expect(coupon.body.data).toMatchObject({ subtotal: 470_000, discount: 47_000, totalBeforeDelivery: 423_000 });
    const address = { name: "Nadia Rahman", phone: "01712345678", email: "nadia@example.test", locationId, address: "Road 7, House 12" };
    const quote = await guest.post("/api/v1/checkout/quote").send({ address, paymentMethod: "cash-on-delivery" }).expect(200);
    expect(quote.body.data).toMatchObject({ subtotal: 470_000, discount: 47_000, deliveryCharge: 6_000, paymentCharge: 0, grandTotal: 429_000, delivery: { scope: "area", baseFee: 4_000, weightFee: 2_000, totalWeightGrams: 1_700, etaMinDays: 1, etaMaxDays: 2 } });
    const outside = await guest.post("/api/v1/checkout/quote").send({ address: { ...address, locationId: outsideLocationId }, paymentMethod: "cash-on-delivery" }).expect(200);
    expect(outside.body.data).toMatchObject({ deliveryCharge: 8_000, delivery: { scope: "default", locationLabel: "Chattogram City" } });
    const manuallyEntered = await guest.post("/api/v1/checkout/quote").send({ location: { districtCode: "dhaka", area: " dhanmondi " } }).expect(200);
    expect(manuallyEntered.body.data).toMatchObject({ deliveryCharge: 6_000, delivery: { scope: "area", locationLabel: "Dhanmondi, Dhaka" } });
    const custom = await guest.post("/api/v1/checkout/quote").send({ address: { ...address, locationId: zoneLocationId }, paymentMethod: "cash-on-delivery" }).expect(200);
    expect(custom.body.data).toMatchObject({ deliveryCharge: 10_000, delivery: { scope: "zone", baseFee: 7_000, weightFee: 3_000 } });
    const manualZone = await guest.post("/api/v1/checkout/quote").send({ location: { districtCode: "dhaka", area: "Savar" } }).expect(200);
    expect(manualZone.body.data).toMatchObject({ deliveryCharge: 10_000, delivery: { scope: "zone" } });
    const free = await guest.post("/api/v1/checkout/quote").send({ address: { ...address, locationId: freeLocationId }, paymentMethod: "cash-on-delivery" }).expect(200);
    expect(free.body.data).toMatchObject({ deliveryCharge: 0, delivery: { scope: "area", freeDeliveryApplied: true } });
    const invalid = await guest.post("/api/v1/checkout/quote").send({ address: { ...address, locationId: new mongoose.Types.ObjectId().toString() }, paymentMethod: "cash-on-delivery" }).expect(422);
    expect(invalid.body.error.code).toBe("DELIVERY_LOCATION_UNAVAILABLE");
  });

  it("creates one COD order for duplicate submissions and snapshots the selected variant", async () => {
    const address = { name: "Nadia Rahman", phone: "01712345678", email: "nadia@example.test", locationId, address: "Road 7, House 12" };
    const idempotencyKey = `checkout_${randomUUID().replaceAll("-", "_")}`;
    const first = await guest.post("/api/v1/checkout/orders").send({ address, paymentMethod: "cash-on-delivery", idempotencyKey }).expect(201);
    const second = await guest.post("/api/v1/checkout/orders").send({ address, paymentMethod: "cash-on-delivery", idempotencyKey }).expect(200);
    expect(second.body.data.duplicate).toBe(true);
    expect(second.body.data.order.orderNumber).toBe(first.body.data.order.orderNumber);
    expect(await Order.countDocuments({ orderNumber: first.body.data.order.orderNumber })).toBe(1);
    expect(await Payment.countDocuments({ order: (await Order.findOne({ orderNumber: first.body.data.order.orderNumber }))!._id })).toBe(1);
    expect((await Product.findById(simpleId))?.stock).toBe(5);
    expect((await ProductVariant.findById(variantId))?.stock).toBe(2);
    const order = await Order.findOne({ orderNumber: first.body.data.order.orderNumber });
    expect(order?.items.find((item) => String(item.variant) === variantId)).toMatchObject({ skuSnapshot: `ORBIT-GR-${suffix.toUpperCase()}`, unitPriceSnapshot: 200_000, quantity: 1 });
    expect(order?.discountTotal).toBe(47_000);
    expect(order?.deliverySnapshot).toMatchObject({ ruleName: "Dhanmondi weighted", locationLabel: "Dhanmondi, Dhaka", baseFee: 4_000, weightFee: 2_000, fee: 6_000, totalWeightGrams: 1_700 });
    await DeliveryRule.updateOne({ _id: order?.deliverySnapshot.rule }, { $set: { fee: 99_000 } });
    expect((await Order.findById(order?._id))?.deliverySnapshot.fee).toBe(6_000);
    await DeliveryRule.updateOne({ _id: order?.deliverySnapshot.rule }, { $set: { fee: 4_000 } });
    expect((await Coupon.findOne({ code: `SAVE10-${suffix.toUpperCase()}` }))?.usageCount).toBe(1);
    expect((await guest.get(`/api/v1/checkout/orders/${first.body.data.order.orderNumber}`).query({ token: first.body.data.confirmationToken }).expect(200)).body.data.orderNumber).toBe(first.body.data.order.orderNumber);
    expect((await guest.get("/api/v1/cart").expect(200)).body.data.items).toEqual([]);
  });

  it("quotes and places a quick order without changing the shopping cart", async () => {
    const shopper = request.agent(app);
    await shopper.get("/api/v1/cart").expect(200);
    await shopper.post("/api/v1/cart/items").send({ productId: simpleId, quantity: 2 }).expect(201);
    const address = { name: "Demo Shopper", phone: "01712345678", locationId, address: "Road 7, House 12" };
    const quickOrder = { productId: variantProductId, variantId, quantity: 1 };
    const quote = await shopper.post("/api/v1/checkout/quote").send({ address, quickOrder }).expect(200);
    expect(quote.body.data).toMatchObject({ subtotal: 200_000, discount: 0, grandTotal: 204_000 });
    await shopper.post("/api/v1/checkout/quote").send({ address, quickOrder: { ...quickOrder, productId: simpleId } }).expect(409);
    const input = { address, quickOrder, idempotencyKey: randomUUID() };
    const placed = await shopper.post("/api/v1/checkout/orders").send(input).expect(201);
    const retry = await shopper.post("/api/v1/checkout/orders").send(input).expect(200);
    expect(placed.body.data.order.items).toEqual([expect.objectContaining({ name: "Orbit Keyboard", quantity: 1 })]);
    expect(retry.body.data.order.orderNumber).toBe(placed.body.data.order.orderNumber);
    expect((await shopper.get("/api/v1/cart").expect(200)).body.data).toMatchObject({ itemCount: 2, subtotal: 180_000 });
  });

  it("rejects stale stock before checkout and supports private phone-based tracking", async () => {
    await guest.post("/api/v1/cart/items").send({ productId: simpleId, quantity: 1 }).expect(201);
    await Product.findByIdAndUpdate(simpleId, { stock: 0 });
    const address = { name: "Nadia Rahman", phone: "01712345678", locationId, address: "Road 7, House 12" };
    expect((await guest.post("/api/v1/checkout/quote").send({ address, paymentMethod: "cash-on-delivery" }).expect(409)).body.error.code).toBe("CART_INVALID");
    const recent = await Order.findOne({ "shippingAddressSnapshot.phone": "+8801712345678" }).sort({ createdAt: -1 });
    const tracked = await request(app).post("/api/v1/checkout/tracking").send({ orderNumber: recent!.orderNumber, phone: "01712345678" }).expect(200);
    expect(tracked.body.data).toMatchObject({ orderNumber: recent!.orderNumber, orderStatus: "confirmed", shipment: { status: "pending" } });
    await request(app).post("/api/v1/checkout/tracking").send({ orderNumber: recent!.orderNumber, phone: "01800000000" }).expect(404);
  });

  it("honors Admin guest-checkout and payment-provider configuration", async () => {
    const adminEmail = `checkout-admin-${suffix}@example.test`;
    await User.create({ displayName: "Checkout Admin", email: adminEmail, passwordHash: await hashPassword("CheckoutSecure123"), role: "super-admin", passwordChangedAt: new Date() });
    const login = await request(app).post("/api/v1/auth/admin/login").send({ email: adminEmail, password: "CheckoutSecure123" }).expect(200);
    const authorization = { Authorization: `Bearer ${login.body.data.accessToken as string}` };
    await request(app).get("/api/v1/admin/settings/checkout").expect(401);
    const adminDelivery = await request(app).get("/api/v1/admin/settings/delivery").set(authorization).expect(200);
    expect(adminDelivery.body.data).toEqual(expect.objectContaining({ zones: expect.any(Array), locations: expect.any(Array), rules: expect.any(Array) }));
    const createdZone = await request(app).post("/api/v1/admin/settings/delivery/zones").set(authorization).send({ name: "Custom Test Zone", code: `CUSTOM-${suffix.toUpperCase()}`, active: true }).expect(201);
    const createdLocation = await request(app).post("/api/v1/admin/settings/delivery/locations").set(authorization).send({ code: `CUSTOM-LOC-${suffix.toUpperCase()}`, label: "Custom Test Area", division: "Dhaka", district: "Gazipur", area: "Board Bazar", zone: createdZone.body.data.id, active: true }).expect(201);
    const createdRule = await request(app).post("/api/v1/admin/settings/delivery/rules").set(authorization).send({ name: "Custom Test Rule", scope: "zone", zone: createdZone.body.data.id, fee: 12_000, weightBrackets: [], etaMinDays: 2, etaMaxDays: 4, active: true }).expect(201);
    await request(app).patch(`/api/v1/admin/settings/delivery/rules/${createdRule.body.data.id}`).set(authorization).send({ name: "Custom Test Rule", scope: "zone", zone: createdZone.body.data.id, fee: 12_000, weightBrackets: [], etaMinDays: 2, etaMaxDays: 4, active: false }).expect(200);
    await request(app).delete(`/api/v1/admin/settings/delivery/rules/${createdRule.body.data.id}`).set(authorization).expect(200);
    await request(app).delete(`/api/v1/admin/settings/delivery/locations/${createdLocation.body.data.id}`).set(authorization).expect(200);
    await request(app).delete(`/api/v1/admin/settings/delivery/zones/${createdZone.body.data.id}`).set(authorization).expect(200);
    const disabled = await request(app).patch("/api/v1/admin/settings/checkout").set(authorization).send({ guestCheckoutEnabled: false, paymentMethods: [
      { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0 },
    ] }).expect(200);
    expect(disabled.body.data.guestCheckoutEnabled).toBe(false);
    await request(app).patch("/api/v1/admin/settings/checkout").set(authorization).send({ guestCheckoutEnabled: true, paymentMethods: [
      { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: false, feeType: "fixed", feeValue: 0 },
    ] }).expect(422);
    const configuredGuest = request.agent(app);
    await configuredGuest.get("/api/v1/cart").expect(200);
    await configuredGuest.post("/api/v1/cart/items").send({ productId: variantProductId, variantId, quantity: 1 }).expect(201);
    const address = { name: "Guest Buyer", phone: "01755555555", locationId, address: "Road 2, House 4" };
    expect((await configuredGuest.post("/api/v1/checkout/quote").send({ address, paymentMethod: "cash-on-delivery" }).expect(401)).body.error.code).toBe("GUEST_CHECKOUT_DISABLED");
    await request(app).patch("/api/v1/admin/settings/checkout").set(authorization).send({ guestCheckoutEnabled: true, paymentMethods: [
      { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0 },
      { code: "bkash", label: "bKash", kind: "manual-wallet", active: true, feeType: "fixed", feeValue: 1_500, instructions: "Payment instructions follow confirmation." },
      { code: "nagad", label: "Nagad", kind: "manual-wallet", active: false, feeType: "fixed", feeValue: 0 },
      { code: "sslcommerz", label: "SSLCommerz", kind: "gateway", active: false, feeType: "fixed", feeValue: 0 },
    ] }).expect(200);
    const quote = await configuredGuest.post("/api/v1/checkout/quote").send({ address, paymentMethod: "bkash" }).expect(200);
    expect(quote.body.data).toMatchObject({ subtotal: 200_000, deliveryCharge: 4_000, paymentCharge: 1_500, grandTotal: 205_500, paymentMethod: { code: "bkash", kind: "manual-wallet" } });
    expect((await configuredGuest.post("/api/v1/checkout/quote").send({ address, paymentMethod: "nagad" }).expect(422)).body.error.code).toBe("PAYMENT_METHOD_UNAVAILABLE");
  });

  it("applies the owner's location and Dhaka area rates and keeps snapshots after rate changes", async () => {
    const adminEmail = `delivery-owner-${suffix}@example.test`;
    await User.create({ displayName: "Delivery Owner", email: adminEmail, passwordHash: await hashPassword("RateOwnerSecure123"), role: "super-admin", passwordChangedAt: new Date() });
    const login = await request(app).post("/api/v1/auth/admin/login").send({ email: adminEmail, password: "RateOwnerSecure123" }).expect(200);
    const authorization = { Authorization: `Bearer ${login.body.data.accessToken as string}` };
    const defaultRule = await DeliveryRule.findOne({ scope: "default" }).orFail();
    const ruleUrl = `/api/v1/admin/settings/delivery/rules/${defaultRule.id as string}`;
    const rule = { name: "Nationwide", scope: "default", fee: 11_500, weightBrackets: [], etaMinDays: 2, etaMaxDays: 5, active: true };
    await request(app).patch(ruleUrl).send(rule).expect(401);
    await request(app).patch(ruleUrl).set(authorization).send(rule).expect(200);

    const shopper = request.agent(app);
    const location = { districtCode: "kurigram", area: "নতুন গ্রাম" };
    const quickOrder = { productId: variantProductId, variantId, quantity: 1 };
    const quote = await shopper.post("/api/v1/checkout/quote").send({ location, quickOrder }).expect(200);
    expect(quote.body.data).toMatchObject({ deliveryCharge: 11_500, grandTotal: 211_500, delivery: { scope: "default", locationCode: "BD-KURIGRAM", district: "Kurigram", division: "Rangpur" } });
    for (const invalidLocation of [{ ...location, districtCode: "unknown" }, { ...location, division: "Dhaka" }, { ...location, locationId }]) {
      await shopper.post("/api/v1/checkout/quote").send({ location: invalidLocation, quickOrder }).expect(422);
    }

    const address = { ...location, name: "Test Customer", phone: "01758123456", address: "বাড়ি ১২, স্কুলের পাশে" };
    const placed = await shopper.post("/api/v1/checkout/orders").send({ address, quickOrder, idempotencyKey: randomUUID() }).expect(201);
    expect(placed.body.data.order).toMatchObject({ address: { area: location.area, line1: address.address, district: "Kurigram" }, totals: { deliveryCharge: 11_500, grandTotal: 211_500 } });
    await request(app).patch(ruleUrl).set(authorization).send({ ...rule, fee: 13_000 }).expect(200);
    expect((await Order.findOne({ orderNumber: placed.body.data.order.orderNumber }))?.deliverySnapshot.fee).toBe(11_500);

    const insideRule = { ...rule, name: "Dhaka city", scope: "district", division: "Dhaka", district: "Dhaka", fee: 6_000, freeAbove: 100 };
    const inside = await request(app).post("/api/v1/admin/settings/delivery/rules").set(authorization).send(insideRule).expect(201);
    const rates = await shopper.get("/api/v1/checkout/options").expect(200);
    expect(rates.body.data.deliveryAreas).toEqual([{ area: "inside-dhaka", fee: 6_000 }, { area: "outside-dhaka", fee: 13_000 }]);

    await Product.updateOne({ _id: simpleId }, { $set: { stock: 2 } });
    const directOrder = { productId: simpleId, quantity: 1 };
    for (const { area: deliveryArea, fee } of rates.body.data.deliveryAreas as Array<{ area: string; fee: number }>) {
      const areaQuote = await shopper.post("/api/v1/checkout/quote").send({ location: { deliveryArea }, quickOrder: directOrder }).expect(200);
      expect(areaQuote.body.data).toMatchObject({ deliveryCharge: fee, grandTotal: 90_000 + fee });
    }
    const simpleAddress = { deliveryArea: "inside-dhaka", name: address.name, phone: address.phone, address: "বাড়ি ১২, মিরপুর, ঢাকা" };
    await shopper.post("/api/v1/checkout/orders").send({ address: { ...simpleAddress, deliveryCharge: 0 }, quickOrder: directOrder, idempotencyKey: randomUUID() }).expect(422);
    const simplePlaced = await shopper.post("/api/v1/checkout/orders").send({ address: simpleAddress, quickOrder: directOrder, idempotencyKey: randomUUID() }).expect(201);
    expect(simplePlaced.body.data.order).toMatchObject({ address: { line1: simpleAddress.address }, delivery: { locationLabel: "Inside Dhaka" }, totals: { deliveryCharge: 6_000 } });
    expect(simplePlaced.body.data.order.address).not.toHaveProperty("district");
    await request(app).patch(`/api/v1/admin/settings/delivery/rules/${inside.body.data.id as string}`).set(authorization).send({ ...insideRule, fee: 7_000 }).expect(200);
    const snapshot = await Order.findOne({ orderNumber: simplePlaced.body.data.order.orderNumber }).orFail();
    expect(snapshot.deliverySnapshot).toMatchObject({ fee: 6_000, locationCode: "INSIDE-DHAKA" });
  });
});
