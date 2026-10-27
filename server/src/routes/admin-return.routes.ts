import { Router } from "express";

import { adminEditReturn, adminReturns } from "../controllers/account.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { accountListQuerySchema, adminReturnUpdateSchema, returnNumberParamsSchema } from "../validators/account.validator.js";

export const adminReturnRouter = Router();
adminReturnRouter.get("/", validateRequest({ query: accountListQuerySchema }), adminReturns);
adminReturnRouter.patch("/:returnNumber", validateRequest({ params: returnNumberParamsSchema, body: adminReturnUpdateSchema }), adminEditReturn);
