import { Types } from "mongoose";

import { Order } from "../models/commerce.js";
import { CourierProvider, CourierWebhookEvent, Shipment } from "../models/fulfillment.js";
import type { CourierProviderCode } from "../validators/courier.validator.js";

export const courierDefaults = [
  { code: "steadfast", name: "Steadfast", capabilities: ["create", "cancel", "track", "webhook"] },
  { code: "pathao", name: "Pathao Courier", capabilities: ["create", "cancel", "track", "webhook"] },
  { code: "redx", name: "RedX", capabilities: ["create", "cancel", "track", "webhook"] },
  { code: "other", name: "Other courier", capabilities: ["create", "cancel", "track", "webhook"] },
] as const;

export async function ensureCourierConfigurations() {
  await CourierProvider.bulkWrite(courierDefaults.map((provider) => ({
    updateOne: {
      filter: { code: provider.code },
      update: { $setOnInsert: { ...provider, enabled: false, environment: "demo", credentialsConfigured: false } },
      upsert: true,
    },
  })));
}

export const listCourierConfigurations = () => CourierProvider.find().sort({ code: 1 }).lean();
export const findCourierConfiguration = (code: CourierProviderCode) => CourierProvider.findOne({ code });
export const findCourierConfigurationForCredentials = (code: CourierProviderCode) => CourierProvider.findOne({ code }).select("+encryptedCredentials +credentialIv +credentialTag");
export const saveCourierCredentials = (code: CourierProviderCode, values: { encryptedCredentials?: string; credentialIv?: string; credentialTag?: string; credentialsConfigured: boolean }) => CourierProvider.updateOne({ code }, values.credentialsConfigured ? { $set: values } : { $set: { credentialsConfigured: false }, $unset: { encryptedCredentials: 1, credentialIv: 1, credentialTag: 1 } });
export const findCourierOrder = (orderNumber: string) => Order.findOne({ orderNumber });
export const findShipmentByOrder = (orderId: Types.ObjectId) => Shipment.findOne({ order: orderId }).select("+idempotencyKey");
export const findShipmentByIdempotencyKey = (idempotencyKey: string) => Shipment.findOne({ idempotencyKey }).select("+idempotencyKey");
export const findShipmentById = (shipmentId: string) => Shipment.findById(shipmentId).select("+idempotencyKey");
export const findShipmentByTracking = (provider: CourierProviderCode, trackingNumber: string) => Shipment.findOne({ providerCodeSnapshot: provider, trackingNumber }).select("+idempotencyKey");
export const findCourierWebhookEvent = (provider: CourierProviderCode, eventId: string) => CourierWebhookEvent.findOne({ provider, eventId }).lean() as unknown as Promise<{ payloadHash: string; status: "processing" | "processed" | "rejected" } | null>;

