import { Router } from "express";

import * as controller from "../controllers/admin-platform.controller.js";
import { authorizePermission } from "../middleware/auth.js";
import { mediaUpload } from "../middleware/media-upload.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  adminIdParamsSchema, adminListQuerySchema, cmsInputSchema, cmsUpdateSchema, couponInputSchema, couponUpdateSchema,
  customerUpdateSchema, mediaAssignmentSchema, mediaInputSchema, mediaListQuerySchema, mediaUpdateSchema, mediaUploadBodySchema, orderCancelSchema, orderListQuerySchema, orderParamsSchema, orderUpdateSchema, reviewUpdateSchema,
  analyticsQuerySchema, searchQuerySchema, settingsUpdateSchema, themeUpdateSchema,
} from "../validators/admin-platform.validator.js";

export const adminPlatformRouter = Router();

adminPlatformRouter.get("/dashboard", controller.dashboard);
adminPlatformRouter.get("/search", validateRequest({ query: searchQuerySchema }), controller.search);
adminPlatformRouter.get("/notifications", controller.notifications);
adminPlatformRouter.patch("/notifications/:id/read", validateRequest({ params: adminIdParamsSchema }), controller.readNotification);

adminPlatformRouter.get("/orders", authorizePermission("orders:read"), validateRequest({ query: orderListQuerySchema }), controller.orders);
adminPlatformRouter.get("/orders/:orderNumber", authorizePermission("orders:read"), validateRequest({ params: orderParamsSchema }), controller.order);
adminPlatformRouter.patch("/orders/:orderNumber", authorizePermission("orders:manage"), validateRequest({ params: orderParamsSchema, body: orderUpdateSchema }), controller.updateOrder);
adminPlatformRouter.post("/orders/:orderNumber/cancel", authorizePermission("orders:manage"), validateRequest({ params: orderParamsSchema, body: orderCancelSchema }), controller.cancelOrder);
adminPlatformRouter.get("/customers", authorizePermission("users:read"), validateRequest({ query: adminListQuerySchema }), controller.customers);
adminPlatformRouter.patch("/customers/:id", authorizePermission("users:manage"), validateRequest({ params: adminIdParamsSchema, body: customerUpdateSchema }), controller.updateCustomer);
adminPlatformRouter.get("/payments", authorizePermission("orders:read"), validateRequest({ query: adminListQuerySchema }), controller.payments);

adminPlatformRouter.get("/coupons", authorizePermission("products:read"), validateRequest({ query: adminListQuerySchema }), controller.coupons);
adminPlatformRouter.post("/coupons", authorizePermission("products:manage"), validateRequest({ body: couponInputSchema }), controller.createCoupon);
adminPlatformRouter.patch("/coupons/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema, body: couponUpdateSchema }), controller.updateCoupon);
adminPlatformRouter.delete("/coupons/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema }), controller.deleteCoupon);

adminPlatformRouter.get("/reviews", authorizePermission("support:manage"), validateRequest({ query: adminListQuerySchema }), controller.reviews);
adminPlatformRouter.patch("/reviews/:id", authorizePermission("support:manage"), validateRequest({ params: adminIdParamsSchema, body: reviewUpdateSchema }), controller.updateReview);
adminPlatformRouter.delete("/reviews/:id", authorizePermission("support:manage"), validateRequest({ params: adminIdParamsSchema }), controller.deleteReview);

adminPlatformRouter.get("/homepage", authorizePermission("products:read"), validateRequest({ query: adminListQuerySchema }), controller.homepage);
adminPlatformRouter.post("/homepage", authorizePermission("products:manage"), validateRequest({ body: cmsInputSchema }), controller.createHomepage);
adminPlatformRouter.patch("/homepage/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema, body: cmsUpdateSchema }), controller.updateHomepage);
adminPlatformRouter.delete("/homepage/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema }), controller.deleteHomepage);

adminPlatformRouter.get("/media", authorizePermission("products:read"), validateRequest({ query: mediaListQuerySchema }), controller.media);
adminPlatformRouter.post("/media", authorizePermission("products:manage"), validateRequest({ body: mediaInputSchema }), controller.createMedia);
adminPlatformRouter.post("/media/upload", authorizePermission("products:manage"), mediaUpload.single("file"), validateRequest({ body: mediaUploadBodySchema }), controller.uploadMedia);
adminPlatformRouter.post("/media/:id/replace", authorizePermission("products:manage"), mediaUpload.single("file"), validateRequest({ params: adminIdParamsSchema, body: mediaUploadBodySchema }), controller.replaceMedia);
adminPlatformRouter.post("/media/:id/assign", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema, body: mediaAssignmentSchema }), controller.assignMedia);
adminPlatformRouter.patch("/media/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema, body: mediaUpdateSchema }), controller.updateMedia);
adminPlatformRouter.delete("/media/:id", authorizePermission("products:manage"), validateRequest({ params: adminIdParamsSchema }), controller.deleteMedia);

adminPlatformRouter.get("/settings", authorizePermission("settings:manage"), controller.settings);
adminPlatformRouter.patch("/settings", authorizePermission("settings:manage"), validateRequest({ body: settingsUpdateSchema }), controller.updateSettings);
adminPlatformRouter.patch("/theme", authorizePermission("settings:manage"), validateRequest({ body: themeUpdateSchema }), controller.updateTheme);
adminPlatformRouter.get("/analytics", authorizePermission("orders:read"), validateRequest({ query: analyticsQuerySchema }), controller.analytics);
