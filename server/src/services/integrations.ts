export interface PaymentGateway {
  createPayment(input: unknown): Promise<unknown>;
  verifyPayment(reference: string): Promise<unknown>;
}

export type CourierProviderCode = "steadfast" | "pathao" | "redx" | "other";
export type CourierMode = "demo" | "live";
export type ShipmentStatus = "pending" | "shipment-created" | "picked-up" | "in-transit" | "out-for-delivery" | "delivered" | "failed" | "returned" | "cancelled";

export interface CourierShipmentInput {
  orderNumber: string;
  recipient: { name: string; phone: string; email?: string; address: string };
  amountToCollect: number;
  currency: "BDT";
  weightGrams?: number;
  note?: string;
}

export interface CourierShipmentResult {
  consignmentId: string;
  trackingNumber: string;
  status: ShipmentStatus;
  providerStatus: string;
  updatedAt: Date;
}

export interface CourierAdapter {
  readonly provider: CourierProviderCode;
  readonly mode: CourierMode;
  readonly capabilities: readonly ("create" | "cancel" | "track" | "webhook")[];
  createShipment(input: CourierShipmentInput): Promise<CourierShipmentResult>;
  cancelShipment(reference: string): Promise<CourierShipmentResult>;
  trackShipment(reference: string): Promise<CourierShipmentResult>;
}

export interface ImageStorage {
  upload(input: Buffer, options?: Record<string, unknown>): Promise<{ url: string; key: string }>;
  remove(key: string): Promise<void>;
}

