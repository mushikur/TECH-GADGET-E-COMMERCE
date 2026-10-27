import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";

describe("GET /api/v1/health", () => {
  it("reports API and database state without leaking connection details", async () => {
    const response = await request(createApp()).get("/api/v1/health").expect(503);

    expect(response.body).toMatchObject({
      success: true,
      message: "API database is unavailable.",
      data: {
        status: "degraded",
        database: "disconnected",
        environment: "test",
      },
    });
    expect(response.body.data.timestamp).toEqual(expect.any(String));
    expect(response.body.data.uptimeSeconds).toEqual(expect.any(Number));
    expect(response.body).not.toHaveProperty("stack");
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("returns the centralized not-found response", async () => {
    const response = await request(createApp()).get("/api/v1/missing").expect(404);

    expect(response.body).toMatchObject({
      success: false,
      message: "The requested API route was not found.",
      error: {
        code: "ROUTE_NOT_FOUND",
      },
    });
  });
});

