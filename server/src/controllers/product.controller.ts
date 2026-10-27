import type { RequestHandler } from "express";

import { getProductBySlug, listProducts } from "../services/product.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { ProductListQuery, ProductSlugParams } from "../validators/product.validator.js";

export const getProducts: RequestHandler = async (request, response) => {
  const query = request.validated?.query as ProductListQuery;
  const result = await listProducts(query);
  sendSuccess(response, result.items, "Products retrieved.", { meta: { pagination: result.pagination } });
};

export const getProduct: RequestHandler = async (request, response) => {
  const { slug } = request.validated?.params as ProductSlugParams;
  sendSuccess(response, await getProductBySlug(slug), "Product retrieved.");
};
