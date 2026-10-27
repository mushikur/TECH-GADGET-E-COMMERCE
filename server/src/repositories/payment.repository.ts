import { Types } from "mongoose";
import { Order } from "../models/commerce.js";
import { SiteSettings } from "../models/experience.js";
import { Payment, PaymentAttempt, PaymentWebhookEvent } from "../models/fulfillment.js";

export const findPaymentOrder = (orderNumber: string) => Order.findOne({ orderNumber }).select("+confirmationTokenHash");
export interface PaymentRecord { _id: Types.ObjectId; order: Types.ObjectId; amount: number; currency: "BDT"; provider?: string | null; providerReference?: string | null; status: string; mode: "demo" | "live" | "not-applicable"; verification: "unverified" | "demo-simulated" | "live-verified" }
export const findPaymentForOrder = (orderId: Types.ObjectId) => Payment.findOne({ order: orderId }).sort({ createdAt: -1 }).lean() as unknown as Promise<PaymentRecord | null>;
export const findAttemptByIdempotencyKey = (idempotencyKey: string) => PaymentAttempt.findOne({ idempotencyKey }).select("+idempotencyKey +callbackNonceHash");
export const findAttemptByAttemptId = (attemptId: string) => PaymentAttempt.findOne({ attemptId }).select("+callbackNonceHash");
export const findPublicPaymentSettings = () => SiteSettings.findOne({ key: "main" }).select("checkout.paymentMethods").lean();
export const findWebhookEvent = (provider: "bkash" | "nagad" | "sslcommerz" | "other-gateway", eventId: string) => PaymentWebhookEvent.findOne({ provider, eventId }).lean() as unknown as Promise<{ payloadHash: string; status: "processing" | "processed" | "rejected" } | null>;

