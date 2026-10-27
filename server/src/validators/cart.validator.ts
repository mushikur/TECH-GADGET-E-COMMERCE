import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const quantity = z.coerce.number().int().min(1).max(99);
const paymentMethod = z.enum(["cash-on-delivery", "bkash", "nagad", "sslcommerz", "other-gateway"]);

const normalizePhone = (value: string) => {
  const compact = value.replace(/[\s()-]/g, "");
  if (/^01\d{9}$/.test(compact)) return `+88${compact}`;
  if (/^8801\d{9}$/.test(compact)) return `+${compact}`;
  return compact;
};

export const addCartItemSchema = z.object({
  productId: objectId,
  variantId: objectId.optional(),
  quantity: quantity.default(1),
}).strict();

export const cartItemParamsSchema = z.object({ itemId: objectId }).strict();
export const purchaseOptionsParamsSchema = z.object({ productId: objectId }).strict();
export const updateCartItemSchema = z.object({ quantity }).strict();
export const couponSchema = z.object({ code: z.string().trim().toUpperCase().min(2).max(40).regex(/^[A-Z0-9-]+$/) }).strict();

export const checkoutAddressSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().transform(normalizePhone).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number.")),
  email: z.string().trim().toLowerCase().email().max(254).optional().or(z.literal("").transform(() => undefined)),
  locationId: objectId,
  address: z.string().trim().min(5).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(20).optional(),
}).strict();

export const checkoutQuoteSchema = z.object({
  address: checkoutAddressSchema,
  paymentMethod: paymentMethod.default("cash-on-delivery"),
}).strict();

export const placeOrderSchema = checkoutQuoteSchema.extend({
  idempotencyKey: z.string().trim().min(16).max(100).regex(/^[A-Za-z0-9_-]+$/),
  customerNote: z.string().trim().max(1000).optional(),
}).strict();

export const confirmationParamsSchema = z.object({ orderNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/) }).strict();
export const confirmationQuerySchema = z.object({ token: z.string().trim().min(32).max(200).optional() }).strict();
export const trackingSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/),
  phone: z.string().trim().transform(normalizePhone).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/)),
}).strict();

export type AddCartItemInput = z.infer<typeof addCartItemSchema>;
export type UpdateCartItemInput = z.infer<typeof updateCartItemSchema>;
export type CartItemParams = z.infer<typeof cartItemParamsSchema>;
export type PurchaseOptionsParams = z.infer<typeof purchaseOptionsParamsSchema>;
export type CouponInput = z.infer<typeof couponSchema>;
export type CheckoutQuoteInput = z.infer<typeof checkoutQuoteSchema>;
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type ConfirmationParams = z.infer<typeof confirmationParamsSchema>;
export type ConfirmationQuery = z.infer<typeof confirmationQuerySchema>;
export type TrackingInput = z.infer<typeof trackingSchema>;
