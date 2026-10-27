import { Router } from "express";

import * as controller from "../controllers/taxonomy.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { brandCreateSchema, brandUpdateSchema, categoryCreateSchema, categoryUpdateSchema, taxonomyIdParamsSchema, taxonomyListQuerySchema } from "../validators/taxonomy.validator.js";

export const adminTaxonomyRouter = Router();
adminTaxonomyRouter.get("/categories", validateRequest({ query: taxonomyListQuerySchema }), controller.categories);
adminTaxonomyRouter.post("/categories", validateRequest({ body: categoryCreateSchema }), controller.createCategory);
adminTaxonomyRouter.patch("/categories/:id", validateRequest({ params: taxonomyIdParamsSchema, body: categoryUpdateSchema }), controller.updateCategory);
adminTaxonomyRouter.delete("/categories/:id", validateRequest({ params: taxonomyIdParamsSchema }), controller.deleteCategory);
adminTaxonomyRouter.get("/brands", validateRequest({ query: taxonomyListQuerySchema }), controller.brands);
adminTaxonomyRouter.post("/brands", validateRequest({ body: brandCreateSchema }), controller.createBrand);
adminTaxonomyRouter.patch("/brands/:id", validateRequest({ params: taxonomyIdParamsSchema, body: brandUpdateSchema }), controller.updateBrand);
adminTaxonomyRouter.delete("/brands/:id", validateRequest({ params: taxonomyIdParamsSchema }), controller.deleteBrand);
