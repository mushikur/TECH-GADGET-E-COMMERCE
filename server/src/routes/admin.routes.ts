import { Router } from "express";

import { authenticate, authorizeAdmin, authorizePermission } from "../middleware/auth.js";
import { sendSuccess } from "../utils/api-response.js";
import { adminCheckoutSettingsRouter } from "./admin-checkout-settings.routes.js";
import { adminProductRouter } from "./admin-product.routes.js";
import { adminTaxonomyRouter } from "./admin-taxonomy.routes.js";
import { adminDeliveryRouter } from "./admin-delivery.routes.js";
import { adminCourierSettingsRouter, adminShipmentRouter } from "./admin-courier.routes.js";
import { adminReturnRouter } from "./admin-return.routes.js";
import { adminPlatformRouter } from "./admin-platform.routes.js";

export const adminRouter = Router();

adminRouter.use(authenticate, authorizeAdmin);
adminRouter.get("/session", (request, response) => {
  sendSuccess(response, { user: request.user }, "Admin session is active.");
});
adminRouter.use("/platform", adminPlatformRouter);
adminRouter.get("/products/access", authorizePermission("products:manage"), (_request, response) => {
  sendSuccess(response, { allowed: true }, "Product management access granted.");
});
adminRouter.use("/products", authorizePermission("products:manage"), adminProductRouter);
adminRouter.use("/taxonomy", authorizePermission("products:manage"), adminTaxonomyRouter);
adminRouter.use("/settings/checkout", authorizePermission("settings:manage"), adminCheckoutSettingsRouter);
adminRouter.use("/settings/delivery", authorizePermission("settings:manage"), adminDeliveryRouter);
adminRouter.use("/settings/couriers", authorizePermission("settings:manage"), adminCourierSettingsRouter);
adminRouter.use("/shipments", authorizePermission("orders:manage"), adminShipmentRouter);
adminRouter.use("/returns", authorizePermission("orders:manage"), adminReturnRouter);
adminRouter.get("/orders/access", authorizePermission("orders:manage"), (_request, response) => {
  sendSuccess(response, { allowed: true }, "Order management access granted.");
});
