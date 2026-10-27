import { Router } from "express";
import * as controller from "../controllers/delivery.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { deliveryIdParamsSchema, deliveryLocationSchema, deliveryRuleSchema, deliveryZoneSchema } from "../validators/delivery.validator.js";

export const adminDeliveryRouter = Router();
adminDeliveryRouter.get("/", controller.settings);
adminDeliveryRouter.post("/zones", validateRequest({ body: deliveryZoneSchema }), controller.createZone);
adminDeliveryRouter.patch("/zones/:id", validateRequest({ params: deliveryIdParamsSchema, body: deliveryZoneSchema }), controller.updateZone);
adminDeliveryRouter.delete("/zones/:id", validateRequest({ params: deliveryIdParamsSchema }), controller.deleteZone);
adminDeliveryRouter.post("/locations", validateRequest({ body: deliveryLocationSchema }), controller.createLocation);
adminDeliveryRouter.patch("/locations/:id", validateRequest({ params: deliveryIdParamsSchema, body: deliveryLocationSchema }), controller.updateLocation);
adminDeliveryRouter.delete("/locations/:id", validateRequest({ params: deliveryIdParamsSchema }), controller.deleteLocation);
adminDeliveryRouter.post("/rules", validateRequest({ body: deliveryRuleSchema }), controller.createRule);
adminDeliveryRouter.patch("/rules/:id", validateRequest({ params: deliveryIdParamsSchema, body: deliveryRuleSchema }), controller.updateRule);
adminDeliveryRouter.delete("/rules/:id", validateRequest({ params: deliveryIdParamsSchema }), controller.deleteRule);
