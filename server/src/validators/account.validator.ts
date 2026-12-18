import { returnReasons, returnStatuses } from "../models/account.js";
import { z } from "zod";

const normalizePhone = (value: string) => {
  const compact = value.replace(/[\s()-]/g, "");
  if (/^01\d{9}$/.test(compact)) return `+88${compact}`;
  if (/^8801\d{9}$/.test(compact)) return `+${compact}`;
  return compact;
};

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const phone = z.string().trim().transform(normalizePhone).pipe(z.string().regex(/^\+[1-9]\d{7,14}$/, "Enter a valid phone number, for example 01712345678."));
const orderNumber = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/);

export const accountListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  status: z.string().trim().min(1).max(40).optional(),
}).strict();

export const orderNumberParamsSchema = z.object({ orderNumber }).strict();
export const idParamsSchema = z.object({ id: objectId }).strict();
export const productParamsSchema = z.object({ productId: objectId }).strict();
export const sessionParamsSchema = z.object({ sessionId: objectId }).strict();
export const returnNumberParamsSchema = z.object({ returnNumber: orderNumber }).strict();

export const addressInputSchema = z.object({
  label: z.string().trim().min(1).max(40),
  recipientName: z.string().trim().min(2).max(120),
  phone,
  locationId: objectId.optional(),
  line1: z.string().trim().min(5, "Enter your complete address.").max(200),
  line2: z.string().trim().max(200).optional(),
  postalCode: z.string().trim().max(20).optional(),
  isDefault: z.boolean().optional(),
}).strict();

export const addressUpdateSchema = addressInputSchema.partial().refine((value) => Object.keys(value).length > 0, "At least one address field is required.");

export const reviewInputSchema = z.object({
  productId: objectId,
  orderNumber,
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().max(160).optional(),
  body: z.string().trim().min(10).max(3000),
  imageIds: z.array(objectId).max(5).default([]),
}).strict();

export const reviewUpdateSchema = z.object({
  rating: z.number().int().min(1).max(5).optional(),
  title: z.string().trim().max(160).nullable().optional(),
  body: z.string().trim().min(10).max(3000).optional(),
  imageIds: z.array(objectId).max(5).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "At least one review field is required.");

export const returnInputSchema = z.object({
  orderNumber,
  orderItemId: objectId,
  quantity: z.number().int().min(1).max(99),
  reason: z.enum(returnReasons),
  details: z.string().trim().min(10).max(1000),
  imageIds: z.array(objectId).max(5).default([]),
}).strict();

export const adminReturnUpdateSchema = z.object({
  status: z.enum(returnStatuses),
  note: z.string().trim().max(500).optional(),
}).strict();

export type AccountListQuery = z.infer<typeof accountListQuerySchema>;
export type AddressInput = z.infer<typeof addressInputSchema>;
export type AddressUpdate = z.infer<typeof addressUpdateSchema>;
export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type ReviewUpdate = z.infer<typeof reviewUpdateSchema>;
export type ReturnInput = z.infer<typeof returnInputSchema>;
export type AdminReturnUpdate = z.infer<typeof adminReturnUpdateSchema>;
