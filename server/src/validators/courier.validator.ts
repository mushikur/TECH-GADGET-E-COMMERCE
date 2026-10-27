import { z } from "zod";

export const courierProviders = ["steadfast", "pathao", "redx", "other"] as const;
export const courierShipmentStatuses = ["pending", "shipment-created", "picked-up", "in-transit", "out-for-delivery", "delivered", "failed", "returned", "cancelled"] as const;

const orderNumber = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/);
const optionalUrl = z.string().trim().url().max(1_000).transform((value) => value || undefined).optional();

export const courierProviderParamsSchema = z.object({ provider: z.enum(courierProviders) }).strict();
export const courierOrderParamsSchema = z.object({ orderNumber }).strict();
export const courierShipmentParamsSchema = z.object({ shipmentId: z.string().trim().regex(/^[a-f\d]{24}$/i) }).strict();

export const courierConfigurationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  enabled: z.boolean(),
  environment: z.enum(["demo", "live"]),
  baseUrl: optionalUrl,
  trackingUrlTemplate: optionalUrl,
  credentials: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9]{1,39}$/), z.string().trim().min(1).max(2_000)).optional(),
  clearCredentials: z.boolean().optional(),
}).strict().superRefine((value, context) => {
  if (value.environment === "live" && value.baseUrl && new URL(value.baseUrl).protocol !== "https:") {
    context.addIssue({ code: "custom", path: ["baseUrl"], message: "Live courier base URLs must use HTTPS." });
  }
  if (value.credentials && value.clearCredentials) {
    context.addIssue({ code: "custom", path: ["credentials"], message: "Credentials cannot be replaced and cleared in the same update." });
  }
});

export const createShipmentSchema = z.object({
  provider: z.enum(courierProviders),
  idempotencyKey: z.string().trim().min(16).max(100).regex(/^[A-Za-z0-9_-]+$/),
}).strict();

export const demoShipmentStatusSchema = z.object({
  status: z.enum(courierShipmentStatuses).refine((status) => !["pending", "failed"].includes(status), "Choose a customer-visible demo status."),
  note: z.string().trim().max(500).transform((value) => value || undefined).optional(),
}).strict();

export const courierWebhookSchema = z.object({
  trackingNumber: z.string().trim().min(2).max(120),
  status: z.enum(courierShipmentStatuses),
  providerStatus: z.string().trim().min(1).max(120),
  occurredAt: z.string().datetime().optional(),
}).strict();

export type CourierProviderCode = (typeof courierProviders)[number];
export type CourierConfigurationInput = z.infer<typeof courierConfigurationSchema>;
export type CreateShipmentInput = z.infer<typeof createShipmentSchema>;
export type DemoShipmentStatusInput = z.infer<typeof demoShipmentStatusSchema>;
export type CourierWebhookInput = z.infer<typeof courierWebhookSchema>;

