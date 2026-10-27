import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import mongoose from "mongoose";

import { Order } from "../models/commerce.js";
import { Payment, PaymentAttempt, PaymentWebhookEvent } from "../models/fulfillment.js";
import {
  findAttemptByAttemptId, findAttemptByIdempotencyKey, findPaymentForOrder, findPaymentOrder,
  findPublicPaymentSettings, findWebhookEvent,
} from "../repositories/payment.repository.js";
import { readProviderCredentials } from "./payment-credentials.service.js";
import { AppError } from "../utils/app-error.js";
import type { DemoPaymentInput, PaymentWebhookInput } from "../validators/payment.validator.js";

type PaymentProvider = "bkash" | "nagad" | "sslcommerz" | "other-gateway";
type Owner = { customerId?: string; confirmationToken?: string };

const hash = (value: string | Buffer) => createHash("sha256").update(value).digest("hex");
const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left); const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

async function authorizedOrder(orderNumber: string, owner: Owner) {
  const order = await findPaymentOrder(orderNumber);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const ownsOrder = Boolean(owner.customerId && order.customer && String(order.customer) === owner.customerId);
  const hasToken = Boolean(owner.confirmationToken && order.confirmationTokenHash && safeEqual(hash(owner.confirmationToken), order.confirmationTokenHash));
  if (!ownsOrder && !hasToken) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  return order;
}

const publicAttempt = (attempt: { attemptId: string; provider: string; mode: string; amount: number; currency: string; status: string; providerReference?: string | null }) => ({
  attemptId: attempt.attemptId, provider: attempt.provider, mode: attempt.mode, demo: attempt.mode === "demo",
  amount: attempt.amount, currency: attempt.currency, status: attempt.status,
  verification: attempt.mode === "demo" && attempt.status === "paid" ? "demo-simulated" : attempt.status === "paid" ? "live-verified" : "unverified",
  ...(attempt.providerReference ? { transactionId: attempt.providerReference } : {}),
});

export async function initiatePayment(orderNumber: string, owner: Owner, idempotencyKey: string) {
  const order = await authorizedOrder(orderNumber, owner);
  const payment = await findPaymentForOrder(order._id);
  if (!payment) throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment record was not found.");
  if (order.paymentMethodSnapshot === "cash-on-delivery") return { requiresPayment: false, payment: { provider: "cash-on-delivery", mode: "not-applicable", demo: false, status: payment.status, verification: payment.verification } };
  if (payment.status === "paid") throw new AppError(409, "PAYMENT_ALREADY_COMPLETED", "This order is already paid.");

  const existing = await findAttemptByIdempotencyKey(idempotencyKey);
  if (existing) {
    if (String(existing.order) !== String(order._id)) throw new AppError(409, "PAYMENT_IDEMPOTENCY_CONFLICT", "This payment request key was already used.");
    return { requiresPayment: true, payment: publicAttempt(existing), action: { type: existing.mode === "demo" ? "demo-existing" : "provider-pending" } };
  }

  const provider = order.paymentMethodSnapshot as PaymentProvider;
  const settings = await findPublicPaymentSettings();
  const method = settings?.checkout?.paymentMethods?.find((candidate) => candidate.code === provider);
  if (!method?.active) throw new AppError(409, "PAYMENT_METHOD_DISABLED", "This payment method is no longer available.");
  if (order.grandTotal < (method.minimumAmount ?? 0) || (method.maximumAmount != null && order.grandTotal > method.maximumAmount)) throw new AppError(422, "PAYMENT_AMOUNT_OUT_OF_RANGE", "The order total is outside this payment method's configured limits.");
  const mode = order.paymentConfigurationSnapshot.mode;
  if (mode === "live") throw new AppError(503, "LIVE_PROVIDER_NOT_VERIFIED", "This live provider adapter is not available until its real provider environment is configured and verified.");
  if (mode !== "demo") throw new AppError(409, "PAYMENT_MODE_INVALID", "This order does not support an online payment session.");

  const attemptId = `pay_${randomBytes(16).toString("hex")}`;
  const nonce = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1_000);
  const attempt = await PaymentAttempt.create({ payment: payment._id, order: order._id, provider, mode, attemptId, idempotencyKey, amount: payment.amount, currency: payment.currency, callbackNonceHash: hash(nonce), expiresAt });
  return { requiresPayment: true, payment: publicAttempt(attempt), action: { type: "demo", attemptToken: `${attemptId}.${nonce}`, expiresAt: expiresAt.toISOString() } };
}

async function finalizeAttempt(attemptId: string, status: "paid" | "failed" | "cancelled", providerReference?: string) {
  const session = await mongoose.startSession();
  let result: { duplicate: boolean; payment: ReturnType<typeof publicAttempt> } | undefined;
  try {
    await session.withTransaction(async () => {
      const attempt = await PaymentAttempt.findOne({ attemptId }).select("+callbackNonceHash").session(session);
      if (!attempt) throw new AppError(404, "PAYMENT_ATTEMPT_NOT_FOUND", "Payment attempt was not found.");
      if (attempt.status !== "initiated") {
        if (attempt.status !== status) throw new AppError(409, "PAYMENT_ALREADY_FINALIZED", "This payment attempt already has a different final state.");
        result = { duplicate: true, payment: publicAttempt(attempt) };
        return;
      }
      attempt.status = status;
      attempt.finalizedAt = new Date();
      if (providerReference) attempt.providerReference = providerReference;
      await attempt.save({ session });
      const verification = attempt.mode === "demo" && status === "paid" ? "demo-simulated" : status === "paid" ? "live-verified" : "unverified";
      await Payment.updateOne({ _id: attempt.payment, status: { $ne: "paid" } }, { $set: { status, verification, ...(providerReference ? { providerReference } : {}), ...(status === "paid" ? { paidAt: new Date() } : {}), ...(status === "failed" ? { failureReason: "Provider reported failure." } : {}) } }, { session });
      await Order.updateOne({ _id: attempt.order }, { $set: { paymentStatus: status, ...(status === "paid" ? { paymentVerifiedAt: new Date(), status: "confirmed" } : {}) } }, { session });
      result = { duplicate: false, payment: publicAttempt(attempt) };
    });
  } finally { await session.endSession(); }
  if (!result) throw new AppError(500, "PAYMENT_FINALIZATION_FAILED", "Payment could not be finalized.");
  return result;
}

export async function completeDemoPayment(input: DemoPaymentInput) {
  const separator = input.attemptToken.indexOf(".");
  if (separator < 1) throw new AppError(401, "INVALID_DEMO_PAYMENT_TOKEN", "The demo payment token is invalid.");
  const attemptId = input.attemptToken.slice(0, separator);
  const nonce = input.attemptToken.slice(separator + 1);
  const attempt = await findAttemptByAttemptId(attemptId);
  if (!attempt || attempt.mode !== "demo" || !attempt.callbackNonceHash || !safeEqual(hash(nonce), attempt.callbackNonceHash)) throw new AppError(401, "INVALID_DEMO_PAYMENT_TOKEN", "The demo payment token is invalid.");
  if (attempt.expiresAt <= new Date()) throw new AppError(410, "PAYMENT_ATTEMPT_EXPIRED", "This demo payment session has expired.");
  const status = input.outcome === "success" ? "paid" : input.outcome;
  return finalizeAttempt(attemptId, status, status === "paid" ? `DEMO-${attemptId}` : undefined);
}

export async function getPaymentStatus(orderNumber: string, owner: Owner) {
  const order = await authorizedOrder(orderNumber, owner);
  const payment = await findPaymentForOrder(order._id);
  if (!payment) throw new AppError(404, "PAYMENT_NOT_FOUND", "Payment record was not found.");
  return { orderNumber: order.orderNumber, orderStatus: order.status, paymentStatus: order.paymentStatus, provider: payment.provider ?? "cash-on-delivery", mode: payment.mode, demo: payment.mode === "demo", verification: payment.verification, amount: payment.amount, currency: payment.currency, ...(payment.providerReference ? { transactionId: payment.providerReference } : {}) };
}

export async function processWebhook(provider: PaymentProvider, eventId: string | undefined, signature: string | undefined, rawBody: Buffer | undefined, input: PaymentWebhookInput) {
  if (!eventId || !signature || !rawBody) throw new AppError(401, "WEBHOOK_AUTHENTICATION_REQUIRED", "Webhook authentication headers are required.");
  if (provider !== "other-gateway") throw new AppError(501, "PROVIDER_WEBHOOK_ADAPTER_UNAVAILABLE", "This provider webhook adapter requires provider-specific verification before live use.");
  const digest = hash(rawBody);
  const previous = await findWebhookEvent(provider, eventId);
  if (previous) {
    if (previous.payloadHash !== digest) throw new AppError(409, "WEBHOOK_REPLAY_MISMATCH", "This webhook event ID was already used with a different payload.");
    if (previous.status === "processed") return { duplicate: true, status: previous.status };
    throw new AppError(409, "WEBHOOK_EVENT_ALREADY_RECEIVED", "This webhook event was already received and cannot be replayed.");
  }
  const credentials = await readProviderCredentials(provider);
  const webhookSecret = credentials?.webhookSecret;
  if (!webhookSecret) throw new AppError(503, "WEBHOOK_SECRET_NOT_CONFIGURED", "Webhook verification is not configured for this provider.");
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!safeEqual(signature.toLowerCase(), expected)) throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Webhook signature verification failed.");
  try {
    await PaymentWebhookEvent.create({ provider, eventId, payloadHash: digest, status: "processing" });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const concurrent = await findWebhookEvent(provider, eventId);
      if (concurrent?.payloadHash !== digest) throw new AppError(409, "WEBHOOK_REPLAY_MISMATCH", "This webhook event ID was already used with a different payload.");
      if (concurrent?.status === "processed") return { duplicate: true, status: concurrent.status };
      throw new AppError(409, "WEBHOOK_EVENT_ALREADY_RECEIVED", "This webhook event was already received and cannot be replayed.");
    }
    throw error;
  }
  try {
    const attempt = await findAttemptByAttemptId(input.attemptId);
    if (!attempt || attempt.provider !== provider || attempt.mode !== "live") throw new AppError(404, "PAYMENT_ATTEMPT_NOT_FOUND", "A matching live payment attempt was not found.");
    const order = await Order.findById(attempt.order).lean();
    if (!order || order.orderNumber !== input.orderNumber) throw new AppError(422, "PAYMENT_ORDER_MISMATCH", "Webhook order does not match the payment attempt.");
    if (attempt.amount !== input.amount || input.amount !== order.grandTotal || input.currency !== attempt.currency) throw new AppError(422, "PAYMENT_AMOUNT_MISMATCH", "Webhook amount does not match the order total.");
    const finalized = await finalizeAttempt(attempt.attemptId, input.status, input.transactionId);
    await PaymentWebhookEvent.updateOne({ provider, eventId, status: "processing" }, { $set: { status: "processed", attempt: attempt._id, processedAt: new Date() } });
    return finalized;
  } catch (error) {
    const reason = error instanceof AppError ? `${error.code}: ${error.message}` : "Webhook processing failed.";
    await PaymentWebhookEvent.updateOne({ provider, eventId, status: "processing" }, { $set: { status: "rejected", rejectionReason: reason, processedAt: new Date() } });
    throw error;
  }
}

