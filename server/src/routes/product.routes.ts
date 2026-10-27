import { Router } from "express";

import { getProduct, getProducts } from "../controllers/product.controller.js";
import { validateRequest } from "../middleware/validate-request.js";
import { productListQuerySchema, productSlugParamsSchema } from "../validators/product.validator.js";

export const productRouter = Router();

productRouter.get("/", validateRequest({ query: productListQuerySchema }), getProducts);
productRouter.get("/:slug", validateRequest({ params: productSlugParamsSchema }), getProduct);
