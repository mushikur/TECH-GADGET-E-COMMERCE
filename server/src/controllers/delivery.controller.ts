import type { Request, RequestHandler } from "express";

import * as service from "../services/delivery.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { DeliveryLocationInput, DeliveryRuleInput, DeliveryZoneInput, LocationSearchInput } from "../validators/delivery.validator.js";

const idFrom = (request: Request) => (request.validated?.params as { id: string }).id;
export const locations: RequestHandler = async (request, response) => sendSuccess(response, await service.searchLocations(request.validated?.query as LocationSearchInput), "Delivery locations retrieved.");
export const settings: RequestHandler = async (_request, response) => sendSuccess(response, await service.getAdminDeliverySettings(), "Delivery settings retrieved.");
export const createZone: RequestHandler = async (request, response) => sendSuccess(response, await service.createZone(request.validated?.body as DeliveryZoneInput), "Delivery zone created.", { status: 201 });
export const updateZone: RequestHandler = async (request, response) => sendSuccess(response, await service.updateZone(idFrom(request), request.validated?.body as DeliveryZoneInput), "Delivery zone updated.");
export const deleteZone: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteZone(idFrom(request)), "Delivery zone deleted.");
export const createLocation: RequestHandler = async (request, response) => sendSuccess(response, await service.createLocation(request.validated?.body as DeliveryLocationInput), "Delivery location created.", { status: 201 });
export const updateLocation: RequestHandler = async (request, response) => sendSuccess(response, await service.updateLocation(idFrom(request), request.validated?.body as DeliveryLocationInput), "Delivery location updated.");
export const deleteLocation: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteLocation(idFrom(request)), "Delivery location deleted.");
export const createRule: RequestHandler = async (request, response) => sendSuccess(response, await service.createRule(request.validated?.body as DeliveryRuleInput), "Delivery rule created.", { status: 201 });
export const updateRule: RequestHandler = async (request, response) => sendSuccess(response, await service.updateRule(idFrom(request), request.validated?.body as DeliveryRuleInput), "Delivery rule updated.");
export const deleteRule: RequestHandler = async (request, response) => sendSuccess(response, await service.deleteRule(idFrom(request)), "Delivery rule deleted.");
