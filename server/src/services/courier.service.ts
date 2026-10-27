import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { Order } from "../models/commerce.js";
import { CourierWebhookEvent, Shipment } from "../models/fulfillment.js";
import {
  ensureCourierConfigurations, findCourierConfiguration, findCourierOrder, findCourierWebhookEvent,
  findShipmentById, findShipmentByIdempotencyKey, findShipmentByOrder, findShipmentByTracking, listCourierConfigurations,
} from "../repositories/courier.repository.js";
import { AppError } from "../utils/app-error.js";
import type { ShipmentStatus } from "./integrations.js";
import { courierAdapter, liveCourierAvailability } from "./courier-adapters.js";
import { clearCourierCredentials, readCourierCredentials, replaceCourierCredentials } from "./courier-credentials.service.js";
import type { CourierConfigurationInput, CourierProviderCode, CourierWebhookInput, CreateShipmentInput, DemoShipmentStatusInput } from "../validators/courier.validator.js";

const statusRank: Record<ShipmentStatus, number> = {
  pending: 0, "shipment-created": 1, "picked-up": 2, "in-transit": 3, "out-for-delivery": 4,
  delivered: 5, failed: 0, cancelled: 6, returned: 6,
};

const orderStatusFor = (status: ShipmentStatus) => {
  if (status === "shipment-created") return "shipment-created";
  if (status === "picked-up") return "picked-up";
  if (status === "in-transit" || status === "out-for-delivery") return "in-transit";
  if (status === "delivered") return "delivered";
  if (status === "cancelled") return "cancelled";
  if (status === "returned") return "returned";
  return undefined;
};

function trackingUrl(template: string | null | undefined, trackingNumber: string | null | undefined) {
  if (!template || !trackingNumber) return undefined;
  return template.replaceAll("{trackingNumber}", encodeURIComponent(trackingNumber));
}

function publicConfiguration(configuration: Awaited<ReturnType<typeof findCourierConfiguration>> extends infer T ? NonNullable<T> : never) {
  return {
    id: String(configuration._id), code: configuration.code, name: configuration.name,
    enabled: configuration.enabled, environment: configuration.environment,
    ...(configuration.baseUrl ? { baseUrl: configuration.baseUrl } : {}),
    ...(configuration.trackingUrlTemplate ? { trackingUrlTemplate: configuration.trackingUrlTemplate } : {}),
    capabilities: configuration.capabilities, credentialsConfigured: configuration.credentialsConfigured,
    liveAdapter: liveCourierAvailability[configuration.code as CourierProviderCode],
  };
}

async function publicShipment(shipment: NonNullable<Awaited<ReturnType<typeof findShipmentById>>>) {
  const configuration = await findCourierConfiguration(shipment.providerCodeSnapshot as CourierProviderCode);
  return {
    id: String(shipment._id), orderId: String(shipment.order), courier: shipment.providerNameSnapshot,
    provider: shipment.providerCodeSnapshot, mode: shipment.mode, demo: shipment.mode === "demo",
    creationState: shipment.creationState, status: shipment.status,
    ...(shipment.consignmentId ? { consignmentId: shipment.consignmentId } : {}),
    ...(shipment.trackingNumber ? { trackingNumber: shipment.trackingNumber } : {}),
    ...(trackingUrl(configuration?.trackingUrlTemplate, shipment.trackingNumber) ? { trackingUrl: trackingUrl(configuration?.trackingUrlTemplate, shipment.trackingNumber) } : {}),
    ...(shipment.providerStatus ? { providerStatus: shipment.providerStatus } : {}),
    ...(shipment.failureReason ? { failureReason: shipment.failureReason } : {}),
    history: shipment.history.map((entry) => ({ status: entry.status, at: entry.at.toISOString(), ...(entry.note ? { note: entry.note } : {}), ...(entry.providerStatus ? { providerStatus: entry.providerStatus } : {}) })),
    lastUpdate: (shipment.lastSyncedAt ?? shipment.updatedAt).toISOString(),
  };
}

export async function getCourierConfigurations() {
  await ensureCourierConfigurations();
  return Promise.all((await listCourierConfigurations()).map(async (item) => {
    const record = await findCourierConfiguration(item.code as CourierProviderCode);
    if (!record) throw new AppError(500, "COURIER_CONFIGURATION_MISSING", "Courier configuration could not be loaded.");
    return publicConfiguration(record);
  }));
}

export async function updateCourierConfiguration(provider: CourierProviderCode, input: CourierConfigurationInput) {
  await ensureCourierConfigurations();
  const configuration = await findCourierConfiguration(provider);
  if (!configuration) throw new AppError(404, "COURIER_CONFIGURATION_NOT_FOUND", "Courier configuration was not found.");
  configuration.name = input.name;
  configuration.enabled = input.enabled;
  configuration.environment = input.environment;
  configuration.baseUrl = input.baseUrl ?? null;
  configuration.trackingUrlTemplate = input.trackingUrlTemplate ?? null;
  await configuration.save();
  if (input.clearCredentials) await clearCourierCredentials(provider);
  else if (input.credentials) await replaceCourierCredentials(provider, input.credentials);
  const saved = await findCourierConfiguration(provider);
  if (!saved) throw new AppError(500, "COURIER_CONFIGURATION_MISSING", "Courier configuration could not be loaded after saving.");
  return publicConfiguration(saved);
}

async function appendStatus(shipment: NonNullable<Awaited<ReturnType<typeof findShipmentById>>>, status: ShipmentStatus, providerStatus: string, note?: string, occurredAt = new Date()) {
  const terminal = ["delivered", "cancelled", "returned"].includes(shipment.status);
  if (terminal && shipment.status !== status) throw new AppError(409, "SHIPMENT_STATUS_TERMINAL", "A completed, cancelled, or returned shipment cannot move to another status.");
  if (!terminal && !["failed", "cancelled", "returned"].includes(status) && statusRank[status] < statusRank[shipment.status as ShipmentStatus]) {
    throw new AppError(409, "SHIPMENT_STATUS_REGRESSION", "Courier status updates cannot move a shipment backwards.");
  }
  if (shipment.status !== status || shipment.providerStatus !== providerStatus) {
    shipment.status = status;
    shipment.providerStatus = providerStatus;
    shipment.history.push({ status, at: occurredAt, providerStatus, ...(note ? { note } : {}) });
  }
  shipment.lastSyncedAt = occurredAt;
  if (status === "picked-up" && !shipment.shippedAt) shipment.shippedAt = occurredAt;
  if (status === "delivered") shipment.deliveredAt = occurredAt;
  if (status === "cancelled") { shipment.cancelledAt = occurredAt; shipment.creationState = "cancelled"; }
  await shipment.save();
  const orderStatus = orderStatusFor(status);
  if (orderStatus) await Order.updateOne({ _id: shipment.order }, { $set: { status: orderStatus } });
}

export async function createCourierShipment(orderNumber: string, input: CreateShipmentInput) {
  const order = await findCourierOrder(orderNumber);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const existing = await findShipmentByOrder(order._id);
  if (existing) return { duplicate: true, shipment: await publicShipment(existing) };
  const idempotent = await findShipmentByIdempotencyKey(input.idempotencyKey);
  if (idempotent) {
    if (String(idempotent.order) !== String(order._id)) throw new AppError(409, "COURIER_IDEMPOTENCY_CONFLICT", "This courier request key was already used for another order.");
    return { duplicate: true, shipment: await publicShipment(idempotent) };
  }
  if (!["confirmed", "processing", "ready-to-ship"].includes(order.status)) throw new AppError(409, "ORDER_NOT_READY_TO_SHIP", "Only confirmed, processing, or ready-to-ship orders can be sent to a courier.");
  await ensureCourierConfigurations();
  const configuration = await findCourierConfiguration(input.provider);
  if (!configuration?.enabled) throw new AppError(409, "COURIER_DISABLED", "This courier is not enabled.");
  if (configuration.environment === "live" && !await readCourierCredentials(input.provider)) throw new AppError(409, "COURIER_CREDENTIALS_REQUIRED", "Live courier credentials are not configured.");

  let shipment;
  try {
    shipment = await Shipment.create({
      order: order._id, courierProvider: configuration._id, providerCodeSnapshot: configuration.code,
      providerNameSnapshot: configuration.name, mode: configuration.environment, idempotencyKey: input.idempotencyKey,
      creationState: "creating", status: "pending", history: [{ status: "pending", note: "Courier creation requested." }],
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const duplicate = await findShipmentByOrder(order._id) ?? await findShipmentByIdempotencyKey(input.idempotencyKey);
      if (duplicate && String(duplicate.order) === String(order._id)) return { duplicate: true, shipment: await publicShipment(duplicate) };
      throw new AppError(409, "COURIER_IDEMPOTENCY_CONFLICT", "This courier request conflicts with an existing shipment.");
    }
    throw error;
  }

  try {
    const adapter = courierAdapter(input.provider, configuration.environment);
    const address = order.shippingAddressSnapshot;
    const result = await adapter.createShipment({
      orderNumber: order.orderNumber,
      recipient: { name: address.recipientName, phone: address.phone, ...(order.guestEmailSnapshot ? { email: order.guestEmailSnapshot } : {}), address: [address.line1, address.line2, address.area, address.district, address.division, address.postalCode].filter(Boolean).join(", ") },
      amountToCollect: order.paymentMethodSnapshot === "cash-on-delivery" ? order.grandTotal : 0,
      currency: "BDT", ...(order.deliverySnapshot.totalWeightGrams != null ? { weightGrams: order.deliverySnapshot.totalWeightGrams } : {}),
      ...(order.customerNote ? { note: order.customerNote } : {}),
    });
    shipment.creationState = "created";
    shipment.consignmentId = result.consignmentId;
    shipment.trackingNumber = result.trackingNumber;
    await appendStatus(shipment, result.status, result.providerStatus, configuration.environment === "demo" ? "Demo courier shipment created. No live booking occurred." : undefined, result.updatedAt);
    return { duplicate: false, shipment: await publicShipment(shipment) };
  } catch (error) {
    shipment.creationState = "failed";
    shipment.status = "failed";
    shipment.failureReason = error instanceof AppError ? error.message : "Courier shipment creation failed.";
    shipment.history.push({ status: "failed", note: shipment.failureReason, providerStatus: "creation_failed" });
    await shipment.save();
    throw error;
  }
}

export async function getCourierShipmentForOrder(orderNumber: string) {
  const order = await findCourierOrder(orderNumber);
  if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found.");
  const shipment = await findShipmentByOrder(order._id);
  if (!shipment) throw new AppError(404, "SHIPMENT_NOT_FOUND", "This order does not have a courier shipment yet.");
  return publicShipment(shipment);
}

export async function cancelCourierShipment(shipmentId: string) {
  const shipment = await findShipmentById(shipmentId);
  if (!shipment) throw new AppError(404, "SHIPMENT_NOT_FOUND", "Shipment was not found.");
  if (["delivered", "returned"].includes(shipment.status)) throw new AppError(409, "SHIPMENT_CANNOT_BE_CANCELLED", "Delivered or returned shipments cannot be cancelled.");
  if (shipment.status === "cancelled") return { duplicate: true, shipment: await publicShipment(shipment) };
  const reference = shipment.consignmentId ?? shipment.trackingNumber;
  if (!reference) throw new AppError(409, "SHIPMENT_REFERENCE_MISSING", "The courier reference is not available.");
  const result = await courierAdapter(shipment.providerCodeSnapshot as CourierProviderCode, shipment.mode).cancelShipment(reference);
  await appendStatus(shipment, "cancelled", result.providerStatus, shipment.mode === "demo" ? "Demo courier shipment cancelled." : undefined, result.updatedAt);
  return { duplicate: false, shipment: await publicShipment(shipment) };
}

export async function refreshCourierShipment(shipmentId: string) {
  const shipment = await findShipmentById(shipmentId);
  if (!shipment) throw new AppError(404, "SHIPMENT_NOT_FOUND", "Shipment was not found.");
  if (shipment.mode === "demo") return publicShipment(shipment);
  const reference = shipment.consignmentId ?? shipment.trackingNumber;
  if (!reference) throw new AppError(409, "SHIPMENT_REFERENCE_MISSING", "The courier reference is not available.");
  const result = await courierAdapter(shipment.providerCodeSnapshot as CourierProviderCode, shipment.mode).trackShipment(reference);
  await appendStatus(shipment, result.status, result.providerStatus, undefined, result.updatedAt);
  return publicShipment(shipment);
}

export async function updateDemoCourierStatus(shipmentId: string, input: DemoShipmentStatusInput) {
  const shipment = await findShipmentById(shipmentId);
  if (!shipment) throw new AppError(404, "SHIPMENT_NOT_FOUND", "Shipment was not found.");
  if (shipment.mode !== "demo") throw new AppError(409, "DEMO_STATUS_LIVE_SHIPMENT", "Demo controls cannot update a live courier shipment.");
  await appendStatus(shipment, input.status as ShipmentStatus, `demo_${input.status.replaceAll("-", "_")}`, input.note ?? "Demo tracking status updated.");
  return publicShipment(shipment);
}

const digest = (payload: Buffer) => createHash("sha256").update(payload).digest("hex");
const safeEqual = (left: string, right: string) => {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

export async function processCourierWebhook(provider: CourierProviderCode, eventId: string | undefined, signature: string | undefined, rawBody: Buffer | undefined, input: CourierWebhookInput) {
  if (!eventId || !signature || !rawBody) throw new AppError(401, "WEBHOOK_AUTHENTICATION_REQUIRED", "Courier webhook authentication headers are required.");
  if (provider !== "other") throw new AppError(501, "COURIER_WEBHOOK_ADAPTER_UNVERIFIED", "This courier webhook requires provider-specific official signature verification before live use.");
  const payloadHash = digest(rawBody);
  const previous = await findCourierWebhookEvent(provider, eventId);
  if (previous) {
    if (previous.payloadHash !== payloadHash) throw new AppError(409, "WEBHOOK_REPLAY_MISMATCH", "This courier event ID was already used with a different payload.");
    if (previous.status === "processed") return { duplicate: true, status: previous.status };
    throw new AppError(409, "WEBHOOK_EVENT_ALREADY_RECEIVED", "This courier event is already being processed or was rejected.");
  }
  const credentials = await readCourierCredentials(provider);
  const webhookSecret = credentials?.webhookSecret;
  if (!webhookSecret) throw new AppError(503, "COURIER_WEBHOOK_SECRET_NOT_CONFIGURED", "Courier webhook verification is not configured.");
  const expected = createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  if (!safeEqual(signature.toLowerCase(), expected)) throw new AppError(401, "INVALID_WEBHOOK_SIGNATURE", "Courier webhook signature verification failed.");
  try {
    await CourierWebhookEvent.create({ provider, eventId, payloadHash, status: "processing" });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      const concurrent = await findCourierWebhookEvent(provider, eventId);
      if (concurrent?.payloadHash !== payloadHash) throw new AppError(409, "WEBHOOK_REPLAY_MISMATCH", "This courier event ID was already used with a different payload.");
      if (concurrent?.status === "processed") return { duplicate: true, status: concurrent.status };
      throw new AppError(409, "WEBHOOK_EVENT_ALREADY_RECEIVED", "This courier event is already being processed.");
    }
    throw error;
  }
  try {
    const shipment = await findShipmentByTracking(provider, input.trackingNumber);
    if (!shipment || shipment.mode !== "live") throw new AppError(404, "SHIPMENT_NOT_FOUND", "A matching live shipment was not found.");
    await appendStatus(shipment, input.status as ShipmentStatus, input.providerStatus, undefined, input.occurredAt ? new Date(input.occurredAt) : new Date());
    await CourierWebhookEvent.updateOne({ provider, eventId, status: "processing" }, { $set: { status: "processed", shipment: shipment._id, processedAt: new Date() } });
    return { duplicate: false, shipment: await publicShipment(shipment) };
  } catch (error) {
    const reason = error instanceof AppError ? `${error.code}: ${error.message}` : "Courier webhook processing failed.";
    await CourierWebhookEvent.updateOne({ provider, eventId, status: "processing" }, { $set: { status: "rejected", rejectionReason: reason, processedAt: new Date() } });
    throw error;
  }
}

