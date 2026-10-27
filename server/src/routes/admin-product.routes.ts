import { Router } from "express";

import * as controller from "../controllers/admin-product.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  adminProductIdParamsSchema,
  adminProductListQuerySchema,
  createAdminProductSchema,
  inventoryUpdateSchema,
  updateAdminProductSchema,
} from "../validators/admin-product.validator.js";

export const adminProductRouter = Router();

adminProductRouter.get("/", validateRequest({ query: adminProductListQuerySchema }), controller.list);
adminProductRouter.post("/", validateRequest({ body: createAdminProductSchema }), controller.create);
adminProductRouter.get("/:id", validateRequest({ params: adminProductIdParamsSchema }), controller.get);
adminProductRouter.patch("/:id", validateRequest({ params: adminProductIdParamsSchema, body: updateAdminProductSchema }), controller.update);
adminProductRouter.delete("/:id", validateRequest({ params: adminProductIdParamsSchema }), controller.remove);
adminProductRouter.post("/:id/archive", validateRequest({ params: adminProductIdParamsSchema }), controller.archive);
adminProductRouter.post("/:id/restore", validateRequest({ params: adminProductIdParamsSchema }), controller.restore);
adminProductRouter.post("/:id/enable", validateRequest({ params: adminProductIdParamsSchema }), controller.enable);
adminProductRouter.post("/:id/disable", validateRequest({ params: adminProductIdParamsSchema }), controller.disable);
adminProductRouter.post("/:id/duplicate", validateRequest({ params: adminProductIdParamsSchema }), controller.duplicate);
adminProductRouter.patch("/:id/inventory", validateRequest({ params: adminProductIdParamsSchema, body: inventoryUpdateSchema }), controller.inventory);
