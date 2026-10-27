import { z } from "zod";

export const paymentProviders = ["bkash", "nagad", "sslcommerz", "other-gateway"] as const;
const orderNumber = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/);

export const paymentOrderParamsSchema = z.object({ orderNumber }).strict();
export const paymentInitiateSchema = z.object({
  confirmationToken: z.string().trim().min(32).max(200).optional(),
  idempotencyKey: z.string().trim().min(16).max(100).regex(/^[A-Za-z0-9_-]+$/),
}).strict();
export const paymentStatusQuerySchema = z.object({ confirmationToken: z.string().trim().min(32).max(200).optional() }).strict();
export const demoPaymentSchema = z.object({
  attemptToken: z.string().trim().min(40).max(300),
  outcome: z.enum(["success", "failed", "cancelled"]),
}).strict();
export const paymentProviderParamsSchema = z.object({ provider: z.enum(paymentProviders) }).strict();
export const paymentWebhookSchema = z.object({
  attemptId: z.string().trim().min(12).max(80),
  orderNumber,
  amount: z.number().int().min(0),
  currency: z.literal("BDT"),
  transactionId: z.string().trim().min(4).max(160),
  status: z.enum(["paid", "failed", "cancelled"]),
}).strict();

export type PaymentOrderParams = z.infer<typeof paymentOrderParamsSchema>;
export type PaymentInitiateInput = z.infer<typeof paymentInitiateSchema>;
export type PaymentStatusQuery = z.infer<typeof paymentStatusQuerySchema>;
export type DemoPaymentInput = z.infer<typeof demoPaymentSchema>;
export type PaymentProviderParams = z.infer<typeof paymentProviderParamsSchema>;
export type PaymentWebhookInput = z.infer<typeof paymentWebhookSchema>;

