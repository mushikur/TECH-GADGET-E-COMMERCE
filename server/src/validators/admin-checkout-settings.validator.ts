import { z } from "zod";

const paymentMethodCodes = ["cash-on-delivery", "bkash", "nagad", "sslcommerz", "other-gateway"] as const;
const expectedKinds = {
  "cash-on-delivery": "cash-on-delivery",
  bkash: "manual-wallet",
  nagad: "manual-wallet",
  sslcommerz: "gateway",
  "other-gateway": "gateway",
} as const;

const optionalText = (maximum: number) => z.string().trim().max(maximum).transform((value) => value || undefined).optional();

const paymentMethodSchema = z.object({
  code: z.enum(paymentMethodCodes),
  label: z.string().trim().min(2).max(80),
  kind: z.enum(["cash-on-delivery", "manual-wallet", "gateway"]),
  active: z.boolean(),
  feeType: z.enum(["fixed", "percent"]),
  feeValue: z.coerce.number().int().min(0).max(1_000_000_000),
  maximumCharge: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  instructions: optionalText(500),
  mode: z.enum(["demo", "live", "not-applicable"]).optional(),
  minimumAmount: z.coerce.number().int().min(0).max(1_000_000_000).default(0),
  maximumAmount: z.coerce.number().int().min(0).max(1_000_000_000).optional(),
  credentialsConfigured: z.boolean().optional(),
  credentials: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9]{1,39}$/), z.string().trim().min(1).max(2_000)).optional(),
  clearCredentials: z.boolean().optional(),
}).strict().superRefine((method, context) => {
  if (method.kind !== expectedKinds[method.code]) {
    context.addIssue({ code: "custom", path: ["kind"], message: "Payment method kind does not match its provider." });
  }
  if (method.feeType === "percent" && method.feeValue > 100) {
    context.addIssue({ code: "custom", path: ["feeValue"], message: "Percentage charges cannot exceed 100%." });
  }
  if (method.code === "cash-on-delivery" && method.mode && method.mode !== "not-applicable") context.addIssue({ code: "custom", path: ["mode"], message: "Cash on delivery cannot have a gateway mode." });
  if (method.code !== "cash-on-delivery" && method.mode === "not-applicable") context.addIssue({ code: "custom", path: ["mode"], message: "Online methods need demo or live mode." });
  if (method.maximumAmount != null && method.maximumAmount < method.minimumAmount) context.addIssue({ code: "custom", path: ["maximumAmount"], message: "Maximum amount must be at least the minimum amount." });
  if (method.code === "cash-on-delivery" && (method.credentials || method.clearCredentials)) context.addIssue({ code: "custom", path: ["credentials"], message: "Cash on delivery does not use provider credentials." });
});

export const checkoutSettingsSchema = z.object({
  guestCheckoutEnabled: z.boolean(),
  paymentMethods: z.array(paymentMethodSchema).min(1).max(paymentMethodCodes.length),
}).strict().superRefine((settings, context) => {
  const codes = settings.paymentMethods.map(({ code }) => code);
  if (new Set(codes).size !== codes.length) {
    context.addIssue({ code: "custom", path: ["paymentMethods"], message: "Payment method codes must be unique." });
  }
  if (!settings.paymentMethods.some(({ active }) => active)) {
    context.addIssue({ code: "custom", path: ["paymentMethods"], message: "At least one payment method must be active." });
  }
});

export type CheckoutSettingsInput = z.infer<typeof checkoutSettingsSchema>;

