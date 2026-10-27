import { model, Schema } from "mongoose";

import { nonNegativeInteger, objectId, optionalText, requiredText } from "./fields.js";

const deliveryZoneSchema = new Schema({
  name: requiredText(120),
  code: { ...requiredText(40), uppercase: true, match: /^[A-Z0-9-]+$/ },
  description: optionalText(500),
  divisions: { type: [String], default: [] },
  active: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw" });
deliveryZoneSchema.index({ code: 1 }, { unique: true });

const deliveryLocationSchema = new Schema({
  code: { ...requiredText(40), uppercase: true, match: /^[A-Z0-9-]+$/ },
  label: requiredText(160),
  division: requiredText(100),
  district: requiredText(100),
  area: optionalText(100),
  zone: objectId("DeliveryZone", false),
  searchTerms: { type: [String], default: [], select: false },
  active: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
deliveryLocationSchema.pre("validate", function () {
  const terms = [this.code, this.label, this.division, this.district, this.area]
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => value.toLowerCase().split(/[^a-z0-9\u0980-\u09ff]+/u))
    .filter(Boolean);
  this.searchTerms = [...new Set(terms)];
});
deliveryLocationSchema.index({ code: 1 }, { unique: true });
deliveryLocationSchema.index({ active: 1, searchTerms: 1 });
deliveryLocationSchema.index({ zone: 1, active: 1 });

const weightBracketSchema = new Schema({
  minWeightGrams: nonNegativeInteger(0),
  maxWeightGrams: { ...nonNegativeInteger(), required: false },
  additionalFee: nonNegativeInteger(0),
}, { _id: false, strict: "throw" });

const deliveryRuleSchema = new Schema({
  name: { ...requiredText(120), default: "Delivery rule" },
  scope: { type: String, required: true, enum: ["area", "district", "division", "zone", "default"] },
  matchKey: { type: String, required: true, select: false },
  zone: objectId("DeliveryZone", false),
  division: optionalText(100),
  district: optionalText(100),
  area: optionalText(100),
  fee: nonNegativeInteger(),
  freeAbove: { ...nonNegativeInteger(), required: false },
  weightBrackets: { type: [weightBracketSchema], default: [] },
  etaMinDays: nonNegativeInteger(),
  etaMaxDays: nonNegativeInteger(),
  active: { type: Boolean, default: true },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
deliveryRuleSchema.pre("validate", function () {
  const normalized = (value?: string | null) => value?.trim().toLowerCase() ?? "";
  switch (this.scope) {
    case "area":
      if (!this.division || !this.district || !this.area) this.invalidate("area", "Area rules need division, district, and area.");
      this.matchKey = `${normalized(this.division)}/${normalized(this.district)}/${normalized(this.area)}`;
      break;
    case "district":
      if (!this.division || !this.district) this.invalidate("district", "District rules need division and district.");
      this.matchKey = `${normalized(this.division)}/${normalized(this.district)}`;
      break;
    case "division":
      if (!this.division) this.invalidate("division", "Division rules need a division.");
      this.matchKey = normalized(this.division);
      break;
    case "zone":
      if (!this.zone) this.invalidate("zone", "Zone rules need a zone.");
      this.matchKey = String(this.zone);
      break;
    case "default":
      this.matchKey = "*";
      break;
  }
  if (this.etaMinDays > this.etaMaxDays) this.invalidate("etaMaxDays", "ETA maximum must be at least the minimum.");
  const brackets = [...this.weightBrackets].sort((left, right) => left.minWeightGrams - right.minWeightGrams);
  for (let index = 0; index < brackets.length; index += 1) {
    const bracket = brackets[index]!;
    if (bracket.maxWeightGrams != null && bracket.maxWeightGrams < bracket.minWeightGrams) this.invalidate("weightBrackets", "Weight bracket maximum must be at least its minimum.");
    const previous = brackets[index - 1];
    if (previous && (previous.maxWeightGrams == null || previous.maxWeightGrams >= bracket.minWeightGrams)) this.invalidate("weightBrackets", "Weight brackets cannot overlap.");
  }
});
deliveryRuleSchema.index({ scope: 1, matchKey: 1 }, { unique: true });
deliveryRuleSchema.index({ active: 1, scope: 1 });

const courierProviderSchema = new Schema({
  name: requiredText(120),
  code: { type: String, required: true, enum: ["steadfast", "pathao", "redx", "other"], lowercase: true },
  enabled: { type: Boolean, default: false },
  environment: { type: String, required: true, enum: ["demo", "live"], default: "demo" },
  baseUrl: optionalText(1000),
  trackingUrlTemplate: optionalText(1000),
  capabilities: { type: [String], enum: ["create", "cancel", "track", "webhook"], default: ["create", "cancel", "track"] },
  credentialsConfigured: { type: Boolean, required: true, default: false },
  encryptedCredentials: { type: String, select: false },
  credentialIv: { type: String, select: false },
  credentialTag: { type: String, select: false },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
courierProviderSchema.index({ code: 1 }, { unique: true });

const paymentSchema = new Schema({
  order: objectId("Order"),
  amount: nonNegativeInteger(),
  currency: { type: String, required: true, enum: ["BDT"], default: "BDT" },
  method: { type: String, required: true, enum: ["cash-on-delivery", "manual-wallet", "gateway"] },
  provider: optionalText(80),
  providerReference: optionalText(160),
  mode: { type: String, required: true, enum: ["demo", "live", "not-applicable"], default: "not-applicable" },
  verification: { type: String, required: true, enum: ["unverified", "demo-simulated", "live-verified"], default: "unverified" },
  status: { type: String, required: true, enum: ["pending", "authorized", "paid", "failed", "refunded", "cancelled"], default: "pending" },
  paidAt: Date,
  failureReason: optionalText(500),
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
paymentSchema.index({ order: 1, createdAt: -1 });
paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ provider: 1, providerReference: 1 }, { unique: true, partialFilterExpression: { providerReference: { $type: "string" } } });

const paymentProviderConfigurationSchema = new Schema({
  provider: { type: String, required: true, enum: ["bkash", "nagad", "sslcommerz", "other-gateway"] },
  credentialsConfigured: { type: Boolean, required: true, default: false },
  encryptedCredentials: { type: String, select: false },
  credentialIv: { type: String, select: false },
  credentialTag: { type: String, select: false },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
paymentProviderConfigurationSchema.index({ provider: 1 }, { unique: true });

const paymentAttemptSchema = new Schema({
  payment: objectId("Payment"),
  order: objectId("Order"),
  provider: { type: String, required: true, enum: ["bkash", "nagad", "sslcommerz", "other-gateway"] },
  mode: { type: String, required: true, enum: ["demo", "live"] },
  attemptId: { ...requiredText(80), immutable: true },
  idempotencyKey: { ...requiredText(100), immutable: true, select: false },
  amount: nonNegativeInteger(),
  currency: { type: String, required: true, enum: ["BDT"], default: "BDT" },
  status: { type: String, required: true, enum: ["initiated", "paid", "failed", "cancelled"], default: "initiated" },
  callbackNonceHash: { ...requiredText(128), select: false, immutable: true },
  providerReference: optionalText(160),
  finalizedAt: Date,
  expiresAt: { type: Date, required: true },
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
paymentAttemptSchema.index({ attemptId: 1 }, { unique: true });
paymentAttemptSchema.index({ idempotencyKey: 1 }, { unique: true });
paymentAttemptSchema.index({ payment: 1, createdAt: -1 });

const paymentWebhookEventSchema = new Schema({
  provider: { type: String, required: true, enum: ["bkash", "nagad", "sslcommerz", "other-gateway"] },
  eventId: requiredText(160),
  payloadHash: requiredText(128),
  status: { type: String, required: true, enum: ["processing", "processed", "rejected"] },
  attempt: objectId("PaymentAttempt", false),
  rejectionReason: optionalText(500),
  processedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, strict: "throw" });
paymentWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const shipmentStatuses = ["pending", "shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "failed", "returned", "cancelled"] as const;
const statusHistorySchema = new Schema({
  status: { type: String, required: true, enum: shipmentStatuses },
  at: { type: Date, required: true, default: Date.now },
  note: optionalText(500),
  providerStatus: optionalText(120),
  providerCode: optionalText(80),
}, { _id: false, strict: "throw" });

const shipmentSchema = new Schema({
  order: objectId("Order"),
  courierProvider: objectId("CourierProvider", false),
  providerCodeSnapshot: { type: String, required: true, enum: ["steadfast", "pathao", "redx", "other"] },
  providerNameSnapshot: requiredText(120),
  mode: { type: String, required: true, enum: ["demo", "live"] },
  idempotencyKey: { ...requiredText(100), immutable: true, select: false },
  creationState: { type: String, required: true, enum: ["creating", "created", "failed", "cancelled"], default: "creating" },
  consignmentId: optionalText(160),
  trackingNumber: optionalText(120),
  status: { type: String, required: true, enum: shipmentStatuses, default: "pending" },
  history: { type: [statusHistorySchema], default: [] },
  providerStatus: optionalText(120),
  failureReason: optionalText(500),
  lastSyncedAt: Date,
  shippedAt: Date,
  deliveredAt: Date,
  cancelledAt: Date,
  estimatedDeliveryAt: Date,
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });
shipmentSchema.pre("validate", function () {
  const latest = this.history.at(-1);
  if (latest && latest.status !== this.status) this.invalidate("history", "Latest history status must match shipment status.");
});
shipmentSchema.index({ order: 1 }, { unique: true });
shipmentSchema.index({ idempotencyKey: 1 }, { unique: true });
shipmentSchema.index({ status: 1, createdAt: -1 });
shipmentSchema.index({ courierProvider: 1, trackingNumber: 1 }, { unique: true, partialFilterExpression: { trackingNumber: { $type: "string" } } });

const courierWebhookEventSchema = new Schema({
  provider: { type: String, required: true, enum: ["steadfast", "pathao", "redx", "other"] },
  eventId: requiredText(160),
  payloadHash: requiredText(128),
  status: { type: String, required: true, enum: ["processing", "processed", "rejected"] },
  shipment: objectId("Shipment", false),
  rejectionReason: optionalText(500),
  processedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, strict: "throw" });
courierWebhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

export const DeliveryZone = model("DeliveryZone", deliveryZoneSchema);
export const DeliveryLocation = model("DeliveryLocation", deliveryLocationSchema);
export const DeliveryRule = model("DeliveryRule", deliveryRuleSchema);
export const CourierProvider = model("CourierProvider", courierProviderSchema);
export const Payment = model("Payment", paymentSchema);
export const PaymentProviderConfiguration = model("PaymentProviderConfiguration", paymentProviderConfigurationSchema);
export const PaymentAttempt = model("PaymentAttempt", paymentAttemptSchema);
export const PaymentWebhookEvent = model("PaymentWebhookEvent", paymentWebhookEventSchema);
export const Shipment = model("Shipment", shipmentSchema);
export const CourierWebhookEvent = model("CourierWebhookEvent", courierWebhookEventSchema);
