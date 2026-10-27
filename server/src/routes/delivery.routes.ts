import { Router } from "express";
import { locations } from "../controllers/delivery.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { locationSearchSchema } from "../validators/delivery.validator.js";

export const deliveryRouter = Router();
deliveryRouter.get("/locations", validateRequest({ query: locationSearchSchema }), locations);
