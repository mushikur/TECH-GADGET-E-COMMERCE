import { Router } from "express";

import { getHealth } from "../controllers/health.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { healthQuerySchema } from "../validators/health.validator.js";

export const healthRouter = Router();

healthRouter.get("/", validateRequest({ query: healthQuerySchema }), getHealth);

