import { Router } from "express";

import * as controller from "../controllers/admin-checkout-settings.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { checkoutSettingsSchema } from "../validators/admin-checkout-settings.validator.js";

export const adminCheckoutSettingsRouter = Router();

adminCheckoutSettingsRouter.get("/", controller.get);
adminCheckoutSettingsRouter.patch("/", validateRequest({ body: checkoutSettingsSchema }), controller.update);

