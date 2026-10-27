import { Router } from "express";

import { config } from "../controllers/storefront-config.controller.js";

export const storefrontConfigRouter = Router();

storefrontConfigRouter.get("/config", config);
