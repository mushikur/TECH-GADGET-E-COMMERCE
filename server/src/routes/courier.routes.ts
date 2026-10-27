import { Router } from "express";
import rateLimit from "express-rate-limit";

import * as controller from "../controllers/courier.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { courierProviderParamsSchema, courierWebhookSchema } from "../validators/courier.validator.js";

const webhookRateLimit = rateLimit({ windowMs: 60 * 1_000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false });

export const courierRouter = Router();
courierRouter.post("/webhooks/:provider", webhookRateLimit, validateRequest({ params: courierProviderParamsSchema, body: courierWebhookSchema }), controller.webhook);

