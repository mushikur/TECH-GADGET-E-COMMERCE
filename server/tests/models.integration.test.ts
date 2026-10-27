import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { Brand, Category, Order, Product, ProductVariant, User } from "../src/models/index.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) {
    throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
  }
}

const integration = uri ? describe : describe.skip;

integration("MongoDB model integration", () => {
  const suffix = randomUUID().slice(0, 8);
  let productId: mongoose.Types.ObjectId;
  let customerId: mongoose.Types.ObjectId;
  let brandId: mongoose.Types.ObjectId;
  let categoryId: mongoose.Types.ObjectId;
  let customerPhone: string;

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), Category.init(), Brand.init(), Product.init(), ProductVariant.init(), Order.init()]);

    customerPhone = `+88017${suffix.replace(/[^0-9]/g, "").padEnd(8, "0").slice(0, 8)}`;
    const customer = await User.create({ displayName: "Test Customer", email: `buyer-${suffix}@example.test`, phone: customerPhone });
    const category = await Category.create({ name: "Audio", slug: `audio-${suffix}` });
    const brand = await Brand.create({ name: "Test Brand", slug: `brand-${suffix}` });
    const product = await Product.create({ name: "Wireless Earbuds", slug: `earbuds-${suffix}`, sku: `EAR-${suffix.toUpperCase()}`, category: category._id, brand: brand._id, basePrice: 350000, costPrice: 200000, stock: 0, hasVariants: true });
    customerId = customer._id;
    categoryId = category._id;
    brandId = brand._id;
    productId = product._id;
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("enforces database unique constraints and creates the intended indexes", async () => {
    await expect(User.create({ displayName: "Duplicate", email: `buyer-${suffix}@example.test` })).rejects.toMatchObject({ code: 11000 });
    await expect(User.create({ displayName: "Duplicate phone", email: `different-${suffix}@example.test`, phone: customerPhone })).rejects.toMatchObject({ code: 11000 });
    await expect(Product.create({ name: "Duplicate SKU", slug: `another-${suffix}`, sku: `EAR-${suffix.toUpperCase()}`, category: categoryId, brand: brandId, basePrice: 100000, costPrice: 50000 })).rejects.toMatchObject({ code: 11000 });

    const indexes = await Product.collection.indexes();
    expect(indexes.some((index) => index.unique && index.key?.sku === 1)).toBe(true);
    expect(indexes.some((index) => index.key?.category === 1 && index.key?.status === 1)).toBe(true);
  });

  it("populates catalog relationships and rejects duplicate variant combinations", async () => {
    const first = await ProductVariant.create({ product: productId, attributes: [{ name: "Color", value: "Black" }, { name: "Capacity", value: "10000mAh" }], sku: `VAR-A-${suffix.toUpperCase()}`, price: 350000, costPrice: 200000, stock: 4 });
    await expect(ProductVariant.create({ product: productId, attributes: [{ name: "capacity", value: "10000MAH" }, { name: "color", value: "BLACK" }], sku: `VAR-B-${suffix.toUpperCase()}`, price: 350000, costPrice: 200000, stock: 4 })).rejects.toMatchObject({ code: 11000 });
    await expect(ProductVariant.create({ product: productId, attributes: [{ name: "Color", value: "White" }], sku: `VAR-A-${suffix.toUpperCase()}`, price: 350000, costPrice: 200000, stock: 4 })).rejects.toMatchObject({ code: 11000 });

    const populatedProduct = await Product.findById(productId).populate("brand category");
    expect(populatedProduct?.brand).toMatchObject({ name: "Test Brand" });
    expect(populatedProduct?.category).toMatchObject({ name: "Audio" });
    const populatedVariant = await ProductVariant.findById(first._id).populate("product");
    expect(populatedVariant?.product).toMatchObject({ name: "Wireless Earbuds" });
  });

  it("retains order item and delivery snapshots after catalog edits", async () => {
    const order = await Order.create({
      orderNumber: `TEC-${suffix.toUpperCase()}`, customer: customerId,
      items: [{ product: productId, productNameSnapshot: "Wireless Earbuds", skuSnapshot: `EAR-${suffix.toUpperCase()}`, variantAttributesSnapshot: [{ name: "Color", value: "Black" }], unitPriceSnapshot: 350000, costPriceSnapshot: 200000, quantity: 1, lineTotal: 350000 }],
      shippingAddressSnapshot: { recipientName: "Test Customer", phone: "+8801712345678", line1: "Road 1", area: "Dhanmondi", district: "Dhaka", division: "Dhaka" },
      deliverySnapshot: { ruleName: "Dhanmondi", scope: "area", locationCode: "DHAKA-DHANMONDI", locationLabel: "Dhanmondi, Dhaka", baseFee: 7000, weightFee: 0, freeDeliveryApplied: false, fee: 7000, etaMinDays: 1, etaMaxDays: 2 },
      paymentConfigurationSnapshot: { title: "Cash on Delivery", kind: "cash-on-delivery", mode: "not-applicable" },
      subtotal: 350000, shippingTotal: 7000, grandTotal: 357000,
    });
    await Product.findByIdAndUpdate(productId, { name: "Renamed Earbuds", basePrice: 390000 }, { runValidators: true });
    const attemptedEdit = await Order.findById(order._id);
    if (!attemptedEdit?.items[0]) throw new Error("Order item snapshot was not stored.");
    attemptedEdit.items[0].productNameSnapshot = "Rewritten Earbuds";
    await expect(attemptedEdit.save()).rejects.toThrow("Order snapshots and totals cannot be changed");
    await expect(Order.updateOne({ _id: order._id }, { $set: { "items.0.productNameSnapshot": "Rewritten Earbuds" } })).rejects.toThrow("Order snapshots and totals cannot be changed");
    await expect(Order.findOneAndReplace({ _id: order._id }, order.toObject())).rejects.toThrow("Replacing orders is not allowed");

    const historical = await Order.findById(order._id);
    expect(historical?.items[0]?.productNameSnapshot).toBe("Wireless Earbuds");
    expect(historical?.items[0]?.unitPriceSnapshot).toBe(350000);
    expect(historical?.items[0]?.costPriceSnapshot).toBe(200000);
    expect(historical?.deliverySnapshot.fee).toBe(7000);
  });
});
