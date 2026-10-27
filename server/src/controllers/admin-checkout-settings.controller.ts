import type { RequestHandler } from "express";

import { getAdminCheckoutSettings, updateAdminCheckoutSettings } from "../services/admin-checkout-settings.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { CheckoutSettingsInput } from "../validators/admin-checkout-settings.validator.js";

export const get: RequestHandler = async (_request, response) => {
  sendSuccess(response, await getAdminCheckoutSettings(), "Checkout settings retrieved.");
};

export const update: RequestHandler = async (request, response) => {
  sendSuccess(response, await updateAdminCheckoutSettings(request.validated?.body as CheckoutSettingsInput), "Checkout settings updated.");
};

