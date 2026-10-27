import { createHash } from "node:crypto";

import type { CourierAdapter, CourierProviderCode, CourierShipmentInput, CourierShipmentResult } from "./integrations.js";
import { AppError } from "../utils/app-error.js";

const demoReference = (provider: CourierProviderCode, orderNumber: string) => {
  const digest = createHash("sha256").update(`${provider}:${orderNumber}`).digest("hex").slice(0, 10).toUpperCase();
  return `DEMO-${provider.toUpperCase()}-${digest}`;
};

class DemoCourierAdapter implements CourierAdapter {
  readonly mode = "demo" as const;
  readonly capabilities = ["create", "cancel", "track"] as const;
  constructor(readonly provider: CourierProviderCode) {}

  async createShipment(input: CourierShipmentInput): Promise<CourierShipmentResult> {
    const reference = demoReference(this.provider, input.orderNumber);
    return { consignmentId: reference, trackingNumber: reference, status: "shipment-created", providerStatus: "demo_created", updatedAt: new Date() };
  }

  async cancelShipment(reference: string): Promise<CourierShipmentResult> {
    return { consignmentId: reference, trackingNumber: reference, status: "cancelled", providerStatus: "demo_cancelled", updatedAt: new Date() };
  }

  async trackShipment(reference: string): Promise<CourierShipmentResult> {
    return { consignmentId: reference, trackingNumber: reference, status: "shipment-created", providerStatus: "demo_created", updatedAt: new Date() };
  }
}

class UnverifiedLiveCourierAdapter implements CourierAdapter {
  readonly mode = "live" as const;
  readonly capabilities = [] as const;
  constructor(readonly provider: CourierProviderCode) {}
  private unavailable(): never {
    throw new AppError(503, "LIVE_COURIER_ADAPTER_UNVERIFIED", `${this.provider} live courier calls are locked until the merchant-only official contract and real provider environment are verified.`);
  }
  async createShipment(input: CourierShipmentInput): Promise<CourierShipmentResult> { void input; return this.unavailable(); }
  async cancelShipment(reference: string): Promise<CourierShipmentResult> { void reference; return this.unavailable(); }
  async trackShipment(reference: string): Promise<CourierShipmentResult> { void reference; return this.unavailable(); }
}

export function courierAdapter(provider: CourierProviderCode, mode: "demo" | "live"): CourierAdapter {
  return mode === "demo" ? new DemoCourierAdapter(provider) : new UnverifiedLiveCourierAdapter(provider);
}

export const liveCourierAvailability: Record<CourierProviderCode, { verified: false; reason: string }> = {
  steadfast: { verified: false, reason: "Official merchant credentials and contract testing are required." },
  pathao: { verified: false, reason: "Official Developer API material is available through the merchant panel and has not been credential-tested here." },
  redx: { verified: false, reason: "A real merchant token and sandbox/live contract test have not been supplied." },
  other: { verified: false, reason: "A custom provider adapter must be implemented and verified before live use." },
};

