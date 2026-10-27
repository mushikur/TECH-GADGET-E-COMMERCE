import { Router } from "express";

import * as controller from "../controllers/courier.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  courierConfigurationSchema, courierOrderParamsSchema, courierProviderParamsSchema, courierShipmentParamsSchema,
  createShipmentSchema, demoShipmentStatusSchema,
} from "../validators/courier.validator.js";

export const adminCourierSettingsRouter = Router();
adminCourierSettingsRouter.get("/", controller.configurations);
adminCourierSettingsRouter.patch("/:provider", validateRequest({ params: courierProviderParamsSchema, body: courierConfigurationSchema }), controller.updateConfiguration);

export const adminShipmentRouter = Router();
adminShipmentRouter.get("/orders/:orderNumber", validateRequest({ params: courierOrderParamsSchema }), controller.shipmentForOrder);
adminShipmentRouter.post("/orders/:orderNumber", validateRequest({ params: courierOrderParamsSchema, body: createShipmentSchema }), controller.createShipment);
adminShipmentRouter.post("/:shipmentId/cancel", validateRequest({ params: courierShipmentParamsSchema }), controller.cancelShipment);
adminShipmentRouter.post("/:shipmentId/refresh", validateRequest({ params: courierShipmentParamsSchema }), controller.refreshShipment);
adminShipmentRouter.post("/:shipmentId/demo-status", validateRequest({ params: courierShipmentParamsSchema, body: demoShipmentStatusSchema }), controller.demoStatus);

