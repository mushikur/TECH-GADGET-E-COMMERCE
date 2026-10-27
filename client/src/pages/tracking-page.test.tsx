// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { TrackingPage } from "./tracking-page";
import { cartService } from "@/services/cart-service";

beforeEach(() => vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("TrackingPage", () => {
  it("renders a clear demo label and responsive shipment timeline", async () => {
    vi.spyOn(cartService, "tracking").mockResolvedValue({
      orderNumber: "NT-20261022-AB12CD34", orderStatus: "in-transit", placedAt: "2026-10-22T10:00:00.000Z",
      deliveryEstimate: { minDays: 1, maxDays: 2 },
      shipment: {
        status: "in-transit", courier: "Steadfast", provider: "steadfast", mode: "demo", demo: true,
        trackingNumber: "DEMO-STEADFAST-123", lastUpdate: "2026-10-22T12:00:00.000Z",
        timeline: [
          { status: "shipment-created", at: "2026-10-22T10:10:00.000Z", note: "Demo shipment created." },
          { status: "in-transit", at: "2026-10-22T12:00:00.000Z" },
        ],
      },
    });
    render(<MemoryRouter initialEntries={["/track-order?orderNumber=NT-20261022-AB12CD34"]}><TrackingPage /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Delivery phone"), { target: { value: "+8801712345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Check status" }));
    await waitFor(() => expect(screen.getByText("DEMO COURIER")).toBeTruthy());
    expect(screen.getByText("DEMO-STEADFAST-123")).toBeTruthy();
    expect(screen.getAllByText("in transit").length).toBeGreaterThan(0);
    expect(screen.getByText("This is simulated tracking for testing. It is not a real courier booking.")).toBeTruthy();
  });
});

