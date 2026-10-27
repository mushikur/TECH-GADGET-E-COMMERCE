import type { RequestHandler } from "express";

import { completeDemoPayment, getPaymentStatus, initiatePayment, processWebhook } from "../services/payment.service.js";
import { sendSuccess } from "../utils/api-response.js";
import type { DemoPaymentInput, PaymentInitiateInput, PaymentOrderParams, PaymentProviderParams, PaymentStatusQuery, PaymentWebhookInput } from "../validators/payment.validator.js";

export const initiate: RequestHandler = async (request, response) => {
  const { orderNumber } = request.validated?.params as PaymentOrderParams;
  const input = request.validated?.body as PaymentInitiateInput;
  sendSuccess(response, await initiatePayment(orderNumber, { ...(request.user ? { customerId: request.user.id } : {}), ...(input.confirmationToken ? { confirmationToken: input.confirmationToken } : {}) }, input.idempotencyKey), "Payment session created.", { status: 201 });
};
export const demoComplete: RequestHandler = async (request, response) => {
  sendSuccess(response, await completeDemoPayment(request.validated?.body as DemoPaymentInput), "Demo payment result recorded.");
};
export const status: RequestHandler = async (request, response) => {
  const { orderNumber } = request.validated?.params as PaymentOrderParams;
  const query = request.validated?.query as PaymentStatusQuery;
  sendSuccess(response, await getPaymentStatus(orderNumber, { ...(request.user ? { customerId: request.user.id } : {}), ...(query.confirmationToken ? { confirmationToken: query.confirmationToken } : {}) }), "Payment status retrieved.");
};
export const webhook: RequestHandler = async (request, response) => {
  const { provider } = request.validated?.params as PaymentProviderParams;
  sendSuccess(response, await processWebhook(provider, request.header("x-payment-event-id"), request.header("x-payment-signature"), request.rawBody, request.validated?.body as PaymentWebhookInput), "Webhook processed.");
};

