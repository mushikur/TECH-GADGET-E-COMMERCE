import { model, Schema } from "mongoose";

import { orderAddressSchema, attributeSchema, nonNegativeInteger, objectId, optionalText, positiveInteger, requiredText, skuPattern } from "./fields.js";

const cartItemSchema = new Schema({
  product: objectId("Product"),
  variant: objectId("ProductVariant", false),
  quantity: positiveInteger(),
}, { strict: "throw" });

const cartSchema = new Schema({
  customer: objectId("User", false),
  guestTokenHash: { ...optionalText(128), select: false },
  items: { type: [cartItemSchema], default: [] },
  coupon: objectId("Coupon", false),
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
cartSchema.pre("validate", function () {
  if (Boolean(this.customer) === Boolean(this.guestTokenHash)) this.invalidate("customer", "A cart must belong to either one customer or one guest session.");
  const keys = this.items.map((item) => `${item.product}:${item.variant ?? "base"}`);
  if (new Set(keys).size !== keys.length) this.invalidate("items", "A product variant can appear only once in a cart.");
});
cartSchema.index({ customer: 1 }, { unique: true, partialFilterExpression: { customer: { $type: "objectId" } } });
cartSchema.index({ guestTokenHash: 1 }, { unique: true, partialFilterExpression: { guestTokenHash: { $type: "string" } } });

const wishlistSchema = new Schema({
  customer: objectId("User"),
  products: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
wishlistSchema.pre("validate", function () {
  const ids = this.products.map(String);
  if (new Set(ids).size !== ids.length) this.invalidate("products", "Wishlist products must be unique.");
});
wishlistSchema.index({ customer: 1 }, { unique: true });

const imageSnapshotSchema = new Schema({
  url: { type: String, required: true, trim: true, maxlength: 2000 },
  alt: optionalText(180),
}, { _id: false, strict: "throw" });

const warrantySnapshotSchema = new Schema({
  durationMonths: nonNegativeInteger(0),
  terms: optionalText(1000),
}, { _id: false, strict: "throw" });

const orderItemSchema = new Schema({
  product: objectId("Product"),
  variant: objectId("ProductVariant", false),
  productNameSnapshot: requiredText(200),
  skuSnapshot: { ...requiredText(64), uppercase: true, match: skuPattern },
  variantAttributesSnapshot: { type: [attributeSchema], default: [] },
  imageSnapshot: imageSnapshotSchema,
  warrantySnapshot: warrantySnapshotSchema,
  unitPriceSnapshot: nonNegativeInteger(),
  costPriceSnapshot: nonNegativeInteger(),
  quantity: positiveInteger(),
  lineTotal: nonNegativeInteger(),
}, { strict: "throw" });

const deliverySnapshotSchema = new Schema({
  rule: objectId("DeliveryRule", false),
  ruleName: requiredText(120),
  scope: { type: String, required: true, enum: ["area", "district", "division", "zone", "default"] },
  locationCode: { ...requiredText(40), uppercase: true },
  locationLabel: requiredText(160),
  zoneName: optionalText(120),
  totalWeightGrams: { ...nonNegativeInteger(), required: false },
  baseFee: nonNegativeInteger(0),
  weightFee: nonNegativeInteger(0),
  freeDeliveryApplied: { type: Boolean, required: true, default: false },
  fee: nonNegativeInteger(),
  etaMinDays: nonNegativeInteger(),
  etaMaxDays: nonNegativeInteger(),
}, { _id: false, strict: "throw" });

const paymentConfigurationSnapshotSchema = new Schema({
  title: requiredText(80),
  kind: { type: String, required: true, enum: ["cash-on-delivery", "manual-wallet", "gateway"] },
  mode: { type: String, required: true, enum: ["demo", "live", "not-applicable"] },
}, { _id: false, strict: "throw" });

export const orderStatuses = ["pending", "confirmed", "processing", "ready-to-ship", "shipment-created", "picked-up", "in-transit", "delivered", "cancelled", "returned", "shipped", "refunded"] as const;
const orderStatusHistorySchema = new Schema({
  status: { type: String, required: true, enum: orderStatuses },
  at: { type: Date, required: true, default: Date.now },
  note: optionalText(500),
  actor: objectId("User", false),
  actorRole: { type: String, required: true, enum: ["customer", "admin", "system"], default: "system" },
}, { _id: false, strict: "throw" });

const orderSchema = new Schema({
  orderNumber: { ...requiredText(40), uppercase: true, match: /^[A-Z0-9-]{6,40}$/, immutable: true },
  customer: { ...objectId("User", false), immutable: true },
  guestEmailSnapshot: { ...optionalText(254), lowercase: true, immutable: true },
  items: { type: [orderItemSchema], required: true, immutable: true, validate: { validator: (value: unknown[]) => value.length > 0, message: "An order needs at least one item." } },
  shippingAddressSnapshot: { type: orderAddressSchema, required: true, immutable: true },
  deliverySnapshot: { type: deliverySnapshotSchema, required: true, immutable: true },
  coupon: objectId("Coupon", false),
  currency: { type: String, required: true, enum: ["BDT"], default: "BDT" },
  paymentMethodSnapshot: { type: String, required: true, enum: ["cash-on-delivery", "bkash", "nagad", "sslcommerz", "other-gateway"], default: "cash-on-delivery" },
  paymentConfigurationSnapshot: { type: paymentConfigurationSnapshotSchema, required: true, immutable: true },
  paymentStatus: { type: String, required: true, enum: ["unpaid", "pending", "paid", "failed", "cancelled", "refunded"], default: "unpaid" },
  paymentVerifiedAt: Date,
  subtotal: nonNegativeInteger(),
  shippingTotal: nonNegativeInteger(),
  paymentCharge: nonNegativeInteger(0),
  discountTotal: nonNegativeInteger(0),
  taxTotal: nonNegativeInteger(0),
  grandTotal: nonNegativeInteger(),
  idempotencyKey: { ...optionalText(100), select: false, immutable: true },
  confirmationTokenHash: { ...optionalText(128), select: false, immutable: true },
  status: { type: String, required: true, enum: orderStatuses, default: "pending" },
  statusHistory: { type: [orderStatusHistorySchema], default: [] },
  cancelledAt: Date,
  cancelledBy: objectId("User", false),
  cancellationReason: optionalText(500),
  customerNote: optionalText(1000),
  placedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
orderSchema.pre("validate", function () {
  const itemTotal = this.items.reduce((sum, item) => sum + item.lineTotal, 0);
  if (this.items.some((item) => item.lineTotal !== item.unitPriceSnapshot * item.quantity)) this.invalidate("items", "Each line total must match its price and quantity snapshot.");
  if (itemTotal !== this.subtotal) this.invalidate("subtotal", "Subtotal must equal the sum of order item snapshots.");
  if (this.subtotal + this.shippingTotal + this.paymentCharge + this.taxTotal - this.discountTotal !== this.grandTotal) this.invalidate("grandTotal", "Grand total does not match its components.");
  if (this.deliverySnapshot && this.deliverySnapshot.fee !== this.shippingTotal) this.invalidate("shippingTotal", "Shipping total must match the delivery rule snapshot.");
  if (this.deliverySnapshot && this.deliverySnapshot.etaMinDays > this.deliverySnapshot.etaMaxDays) this.invalidate("deliverySnapshot", "Delivery ETA range is invalid.");
  if (this.deliverySnapshot?.freeDeliveryApplied && this.deliverySnapshot.fee !== 0) this.invalidate("deliverySnapshot", "A free delivery snapshot cannot contain a delivery fee.");
  if (this.deliverySnapshot && !this.deliverySnapshot.freeDeliveryApplied && this.deliverySnapshot.baseFee + this.deliverySnapshot.weightFee !== this.deliverySnapshot.fee) this.invalidate("deliverySnapshot", "Delivery fee components do not match the snapshot total.");
  const latestStatus = this.statusHistory.at(-1);
  if (latestStatus && latestStatus.status !== this.status) this.invalidate("statusHistory", "Latest order history status must match the order status.");
});
const immutableOrderPaths = [
  "orderNumber", "customer", "guestEmailSnapshot", "items", "shippingAddressSnapshot", "deliverySnapshot", "coupon",
  "currency", "paymentMethodSnapshot", "paymentConfigurationSnapshot", "subtotal", "shippingTotal", "paymentCharge", "discountTotal", "taxTotal", "grandTotal", "idempotencyKey", "confirmationTokenHash", "placedAt",
];
const isImmutableOrderPath = (path: string) => immutableOrderPaths.some((field) => path === field || path.startsWith(`${field}.`));

orderSchema.pre("save", function () {
  if (!this.isNew && immutableOrderPaths.some((path) => this.isModified(path))) {
    throw new Error("Order snapshots and totals cannot be changed after creation.");
  }
});
orderSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const update = this.getUpdate();
  if (!update) return;
  if (Array.isArray(update)) throw new Error("Pipeline updates are not allowed for orders.");
  for (const [operator, value] of Object.entries(update)) {
    if (operator === "$rename") throw new Error("Renaming order fields is not allowed.");
    const paths = operator.startsWith("$") && value && typeof value === "object" ? Object.keys(value) : [operator];
    if (paths.some(isImmutableOrderPath)) throw new Error("Order snapshots and totals cannot be changed after creation.");
  }
});
orderSchema.pre(["replaceOne", "findOneAndReplace"], function () {
  throw new Error("Replacing orders is not allowed.");
});
orderSchema.index({ orderNumber: 1 }, { unique: true });
orderSchema.index({ idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: "string" } } });
orderSchema.index({ placedAt: -1 });
orderSchema.index({ customer: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });

export const Cart = model("Cart", cartSchema);
export const Wishlist = model("Wishlist", wishlistSchema);
export const Order = model("Order", orderSchema);
