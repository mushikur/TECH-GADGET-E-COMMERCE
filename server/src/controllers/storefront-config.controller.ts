import type { RequestHandler } from "express";

import { getStorefrontConfig } from "../services/storefront-config.service.js";
import { sendSuccess } from "../utils/api-response.js";

export const config: RequestHandler = async (_request, response) => {
  response.setHeader("Cache-Control", "public, no-cache");
  return sendSuccess(response, await getStorefrontConfig(), "Storefront configuration retrieved.");
};
