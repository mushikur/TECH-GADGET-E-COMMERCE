import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Must be a valid ObjectId.");
const optionalText = (maximum: number) => z.string().trim().max(maximum).optional();

const taxonomyBase = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(140),
  description: optionalText(1000),
  status: z.enum(["active", "hidden"]).default("active"),
}).strict();

export const categoryCreateSchema = taxonomyBase.extend({
  parent: objectId.optional(),
  image: objectId.optional(),
  sortOrder: z.number().int().min(0).max(100_000).default(0),
}).strict();
export const categoryUpdateSchema = categoryCreateSchema.partial().extend({ parent: objectId.nullable().optional(), image: objectId.nullable().optional() }).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export const brandCreateSchema = taxonomyBase.extend({ logo: objectId.optional() }).strict();
export const brandUpdateSchema = brandCreateSchema.partial().extend({ logo: objectId.nullable().optional() }).strict().refine((value) => Object.keys(value).length > 0, "At least one field is required.");

export const taxonomyIdParamsSchema = z.object({ id: objectId }).strict();
export const taxonomyListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  q: z.string().trim().min(1).max(100).optional(),
  status: z.enum(["active", "hidden"]).optional(),
  parent: z.union([objectId, z.enum(["root", "all"])]).default("all"),
}).strict();

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type BrandCreateInput = z.infer<typeof brandCreateSchema>;
export type BrandUpdateInput = z.infer<typeof brandUpdateSchema>;
export type TaxonomyListQuery = z.infer<typeof taxonomyListQuerySchema>;
