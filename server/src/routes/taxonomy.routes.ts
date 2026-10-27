import { Router } from "express";

import { facets } from "../controllers/taxonomy.controller.js";

export const taxonomyRouter = Router();
taxonomyRouter.get("/facets", facets);
