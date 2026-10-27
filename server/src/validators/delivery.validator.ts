import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const money = z.number().int().min(0).max(100_000_000);

export const deliveryIdParamsSchema = z.object({ id: objectId }).strict();
export const locationSearchSchema = z.object({
  q: z.string().trim().max(100).default(""),
  limit: z.coerce.number().int().min(1).max(50).default(20),
}).strict();

export const deliveryZoneSchema = z.object({
  name: z.string().trim().min(1).max(120),
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]+$/).max(40),
  description: z.string().trim().max(500).optional(),
  active: z.boolean().default(true),
}).strict();

export const deliveryLocationSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]+$/).max(40),
  label: z.string().trim().min(1).max(160),
  division: z.string().trim().min(1).max(100),
  district: z.string().trim().min(1).max(100),
  area: z.string().trim().max(100).optional(),
  zone: objectId.optional(),
  active: z.boolean().default(true),
}).strict();

const weightBracket = z.object({
  minWeightGrams: z.number().int().min(0),
  maxWeightGrams: z.number().int().min(0).optional(),
  additionalFee: money,
}).strict();

export const deliveryRuleSchema = z.object({
  name: z.string().trim().min(1).max(120),
  scope: z.enum(["area", "district", "division", "zone", "default"]),
  zone: objectId.optional(),
  division: z.string().trim().max(100).optional(),
  district: z.string().trim().max(100).optional(),
  area: z.string().trim().max(100).optional(),
  fee: money,
  freeAbove: money.optional(),
  weightBrackets: z.array(weightBracket).max(50).default([]),
  etaMinDays: z.number().int().min(0).max(90),
  etaMaxDays: z.number().int().min(0).max(90),
  active: z.boolean().default(true),
}).strict().superRefine((value, context) => {
  const required = (field: "division" | "district" | "area" | "zone") => {
    if (!value[field]) context.addIssue({ code: "custom", path: [field], message: `${field} is required for this rule.` });
  };
  if (value.scope === "division" || value.scope === "district" || value.scope === "area") required("division");
  if (value.scope === "district" || value.scope === "area") required("district");
  if (value.scope === "area") required("area");
  if (value.scope === "zone") required("zone");
  if (value.etaMaxDays < value.etaMinDays) context.addIssue({ code: "custom", path: ["etaMaxDays"], message: "Maximum ETA must be at least the minimum." });
  const sorted = [...value.weightBrackets].sort((left, right) => left.minWeightGrams - right.minWeightGrams);
  sorted.forEach((bracket, index) => {
    if (bracket.maxWeightGrams !== undefined && bracket.maxWeightGrams < bracket.minWeightGrams) context.addIssue({ code: "custom", path: ["weightBrackets"], message: "A weight range has an invalid maximum." });
    const previous = sorted[index - 1];
    if (previous && (previous.maxWeightGrams === undefined || previous.maxWeightGrams >= bracket.minWeightGrams)) context.addIssue({ code: "custom", path: ["weightBrackets"], message: "Weight ranges cannot overlap." });
  });
});

export type LocationSearchInput = z.infer<typeof locationSearchSchema>;
export type DeliveryZoneInput = z.infer<typeof deliveryZoneSchema>;
export type DeliveryLocationInput = z.infer<typeof deliveryLocationSchema>;
export type DeliveryRuleInput = z.infer<typeof deliveryRuleSchema>;
