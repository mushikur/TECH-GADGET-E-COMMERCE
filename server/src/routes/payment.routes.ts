import { Router } from "express";
import rateLimit from "express-rate-limit";

import * as controller from "../controllers/payment.controller.js";
import { authenticateOptional } from "../middleware/auth.js";
import { validateRequest } from "../middleware/validate-request.js";
import { demoPaymentSchema, paymentInitiateSchema, paymentOrderParamsSchema, paymentProviderParamsSchema, paymentStatusQuerySchema, paymentWebhookSchema } from "../validators/payment.validator.js";

const paymentRateLimit = rateLimit({ windowMs: 15 * 60 * 1_000, limit: 40, standardHeaders: "draft-8", legacyHeaders: false });
const webhookRateLimit = rateLimit({ windowMs: 60 * 1_000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false });

export const paymentRouter = Router();
paymentRouter.post("/demo/complete", paymentRateLimit, validateRequest({ body: demoPaymentSchema }), controller.demoComplete);
paymentRouter.post("/webhooks/:provider", webhookRateLimit, validateRequest({ params: paymentProviderParamsSchema, body: paymentWebhookSchema }), controller.webhook);
paymentRouter.post("/:orderNumber/initiate", paymentRateLimit, authenticateOptional, validateRequest({ params: paymentOrderParamsSchema, body: paymentInitiateSchema }), controller.initiate);
paymentRouter.get("/:orderNumber/status", paymentRateLimit, authenticateOptional, validateRequest({ params: paymentOrderParamsSchema, query: paymentStatusQuerySchema }), controller.status);

