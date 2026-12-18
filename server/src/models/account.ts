import { model, Schema } from "mongoose";

import { attributeSchema, nonNegativeInteger, objectId, optionalText, phonePattern, positiveInteger, requiredText } from "./fields.js";

const customerAddressSchema = new Schema({
  customer: objectId("User"),
  label: requiredText(40),
  recipientName: requiredText(120),
  phone: { type: String, required: true, trim: true, match: phonePattern },
  location: objectId("DeliveryLocation", false),
  locationCodeSnapshot: { ...optionalText(40), uppercase: true },
  locationLabelSnapshot: optionalText(160),
  line1: requiredText(200),
  line2: optionalText(200),
  area: optionalText(100),
  district: optionalText(100),
  division: optionalText(100),
  postalCode: optionalText(20),
  countryCode: { type: String, required: true, enum: ["BD"], default: "BD" },
  isDefault: { type: Boolean, required: true, default: false },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
customerAddressSchema.index({ customer: 1, createdAt: -1 });
customerAddressSchema.index(
  { customer: 1, isDefault: 1 },
  { unique: true, partialFilterExpression: { isDefault: true } },
);

export const returnStatuses = ["requested", "under-review", "approved", "rejected", "received", "refunded", "cancelled"] as const;
export const returnReasons = ["defective", "damaged", "wrong-item", "not-as-described", "changed-mind", "other"] as const;

const returnStatusHistorySchema = new Schema({
  status: { type: String, required: true, enum: returnStatuses },
  at: { type: Date, required: true, default: Date.now },
  note: optionalText(500),
  actor: objectId("User"),
  actorRole: { type: String, required: true, enum: ["customer", "admin"], default: "customer" },
}, { _id: false, strict: "throw" });

const returnItemSnapshotSchema = new Schema({
  orderItemId: { type: Schema.Types.ObjectId, required: true },
  product: objectId("Product"),
  productName: requiredText(200),
  sku: requiredText(64),
  variantAttributes: { type: [attributeSchema], default: [] },
  imageUrl: optionalText(2000),
  quantity: positiveInteger(),
  unitPrice: nonNegativeInteger(),
  lineTotal: nonNegativeInteger(),
}, { _id: false, strict: "throw" });

const returnRequestSchema = new Schema({
  returnNumber: { ...requiredText(40), uppercase: true, immutable: true },
  customer: { ...objectId("User"), immutable: true },
  order: { ...objectId("Order"), immutable: true },
  orderNumberSnapshot: { ...requiredText(40), uppercase: true, immutable: true },
  item: { type: returnItemSnapshotSchema, required: true },
  reason: { type: String, required: true, enum: returnReasons },
  details: requiredText(1000),
  images: { type: [{ type: Schema.Types.ObjectId, ref: "MediaAsset" }], default: [] },
  status: { type: String, required: true, enum: returnStatuses, default: "requested" },
  history: { type: [returnStatusHistorySchema], default: [] },
  reviewedBy: objectId("User", false),
  reviewedAt: Date,
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
returnRequestSchema.pre("validate", function () {
  if (this.item && this.item.lineTotal !== this.item.unitPrice * this.item.quantity) this.invalidate("item", "Return line total must match the item price and quantity.");
  const latest = this.history.at(-1);
  if (latest && latest.status !== this.status) this.invalidate("history", "Latest return history status must match the return status.");
});
const immutableReturnPaths = ["returnNumber", "customer", "order", "orderNumberSnapshot", "item", "reason", "details", "images"];
const isImmutableReturnPath = (path: string) => immutableReturnPaths.some((field) => path === field || path.startsWith(`${field}.`));
returnRequestSchema.pre("save", function () {
  if (!this.isNew && immutableReturnPaths.some((path) => this.isModified(path))) throw new Error("Return request snapshots cannot be changed after creation.");
});
returnRequestSchema.pre(["updateOne", "updateMany", "findOneAndUpdate"], function () {
  const update = this.getUpdate();
  if (!update) return;
  if (Array.isArray(update)) throw new Error("Pipeline updates are not allowed for return requests.");
  for (const [operator, value] of Object.entries(update)) {
    if (operator === "$rename") throw new Error("Renaming return request fields is not allowed.");
    const paths = operator.startsWith("$") && value && typeof value === "object" ? Object.keys(value) : [operator];
    if (paths.some(isImmutableReturnPath)) throw new Error("Return request snapshots cannot be changed after creation.");
  }
});
returnRequestSchema.index({ returnNumber: 1 }, { unique: true });
returnRequestSchema.index({ customer: 1, createdAt: -1 });
returnRequestSchema.index({ order: 1, "item.orderItemId": 1 }, { unique: true });
returnRequestSchema.index({ status: 1, createdAt: -1 });

export const CustomerAddress = model("CustomerAddress", customerAddressSchema);
export const ReturnRequest = model("ReturnRequest", returnRequestSchema);
