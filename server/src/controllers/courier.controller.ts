import type { RequestHandler } from "express";

import {
  cancelCourierShipment, createCourierShipment, getCourierConfigurations, getCourierShipmentForOrder,
  processCourierWebhook, refreshCourierShipment, updateCourierConfiguration, updateDemoCourierStatus,
} from "../services/courier.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { CourierConfigurationInput, CourierProviderCode, CourierWebhookInput, CreateShipmentInput, DemoShipmentStatusInput } from "../validators/courier.validator.js";

export const configurations: RequestHandler = async (_request, response) => {
  sendSuccess(response, await getCourierConfigurations(), "Courier configurations retrieved.");
};

export const updateConfiguration: RequestHandler = async (request, response) => {
  const { provider } = request.validated?.params as { provider: CourierProviderCode };
  sendSuccess(response, await updateCourierConfiguration(provider, request.validated?.body as CourierConfigurationInput), "Courier configuration updated.");
};

export const createShipment: RequestHandler = async (request, response) => {
  const { orderNumber } = request.validated?.params as { orderNumber: string };
  const result = await createCourierShipment(orderNumber, request.validated?.body as CreateShipmentInput);
  sendSuccess(response, result, result.duplicate ? "Existing shipment returned." : "Courier shipment created.", { status: result.duplicate ? 200 : 201 });
};

export const shipmentForOrder: RequestHandler = async (request, response) => {
  const { orderNumber } = request.validated?.params as { orderNumber: string };
  sendSuccess(response, await getCourierShipmentForOrder(orderNumber), "Courier shipment retrieved.");
};

export const cancelShipment: RequestHandler = async (request, response) => {
  const { shipmentId } = request.validated?.params as { shipmentId: string };
  sendSuccess(response, await cancelCourierShipment(shipmentId), "Courier shipment cancelled.");
};

export const refreshShipment: RequestHandler = async (request, response) => {
  const { shipmentId } = request.validated?.params as { shipmentId: string };
  sendSuccess(response, await refreshCourierShipment(shipmentId), "Courier shipment status refreshed.");
};

export const demoStatus: RequestHandler = async (request, response) => {
  const { shipmentId } = request.validated?.params as { shipmentId: string };
  sendSuccess(response, await updateDemoCourierStatus(shipmentId, request.validated?.body as DemoShipmentStatusInput), "Demo courier status updated.");
};

export const webhook: RequestHandler = async (request, response) => {
  const { provider } = request.validated?.params as { provider: CourierProviderCode };
  sendSuccess(response, await processCourierWebhook(provider, request.header("x-courier-event-id"), request.header("x-courier-signature"), request.rawBody, request.validated?.body as CourierWebhookInput), "Courier webhook processed.");
};

