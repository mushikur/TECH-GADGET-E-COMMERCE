import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";

import { createApp, sanitizeLoggedRequest, sanitizeLoggedResponse } from "../src/app.js";
import { env } from "../src/config/env.js";
import { authenticate, authorize } from "../src/middleware/auth.js";
import { errorHandler } from "../src/middleware/error-handler.js";
import { validateRequest } from "../src/middleware/validate-request.js";
import { paginationMeta } from "../src/utils/pagination.js";

describe("API request validation and errors", () => {
  it("rejects invalid catalog filters with field-level details", async () => {
    const response = await request(createApp()).get("/api/v1/products?page=0&limit=51&category=bad").expect(422);
    expect(response.body).toMatchObject({ success: false, message: "Request validation failed.", error: { code: "VALIDATION_ERROR" } });
    expect(response.body.error.details.map((detail: { field: string }) => detail.field)).toEqual(expect.arrayContaining(["page", "limit", "category"]));
  });

  it("rejects unknown query operators and inverted price ranges", async () => {
    await request(createApp()).get("/api/v1/products?%24where=1").expect(422);
    const response = await request(createApp()).get("/api/v1/products?minBasePrice=500&maxBasePrice=400").expect(422);
    expect(response.body.error.details).toEqual(expect.arrayContaining([{ field: "maxBasePrice", message: expect.any(String) }]));
    const discoveryRange = await request(createApp()).get("/api/v1/products?minPrice=900&maxPrice=100&minRating=7").expect(422);
    expect(discoveryRange.body.error.details.map((detail: { field: string }) => detail.field)).toEqual(expect.arrayContaining(["maxPrice", "minRating"]));
  });

  it("validates and trims JSON bodies before they reach a controller", async () => {
    const app = express();
    app.use(express.json());
    app.post("/echo", validateRequest({ body: z.object({ name: z.string().trim().min(1) }).strict() }), (req, res) => {
      res.json({ name: (req.validated?.body as { name: string }).name });
    });
    app.use(errorHandler);
    expect((await request(app).post("/echo").send({ name: "  Orbit  " }).expect(200)).body.name).toBe("Orbit");
    expect((await request(app).post("/echo").send({ name: "Orbit", $where: "true" }).expect(422)).body.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns a consistent malformed-JSON error without a stack trace", async () => {
    const response = await request(createApp()).post("/api/v1/products").set("Content-Type", "application/json").send("{bad").expect(400);
    expect(response.body).toMatchObject({ success: false, message: "Request JSON is malformed.", error: { code: "MALFORMED_JSON" } });
    expect(response.body).not.toHaveProperty("stack");
  });

  it("normalizes unexpected failures without exposing internals", async () => {
    const app = express();
    app.get("/boom", () => { throw new Error("private database detail"); });
    app.use(errorHandler);
    const response = await request(app).get("/boom").expect(500);
    expect(response.body).toEqual({ success: false, message: "An unexpected server error occurred.", error: { code: "INTERNAL_SERVER_ERROR" } });
  });

  it("applies security headers, rate limits, and the configured CORS allowlist", async () => {
    const app = createApp();
    const allowed = await request(app).get("/api/v1/health").set("Origin", "http://localhost:5173").expect(503);
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(allowed.headers["x-content-type-options"]).toBe("nosniff");
    expect(allowed.headers["ratelimit"]).toEqual(expect.any(String));
    const denied = await request(app).get("/api/v1/health").set("Origin", "https://untrusted.example").expect(403);
    expect(denied.body.error.code).toBe("CORS_ORIGIN_DENIED");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("redacts credentials, signatures, cookies, and confirmation tokens from HTTP logs", () => {
    const requestLog = sanitizeLoggedRequest({
      url: "/api/v1/checkout/orders/ORDER-1?token=guest-secret&safe=value",
      query: { token: "guest-secret", safe: "value" },
      headers: { authorization: "Bearer access-secret", cookie: "tc_refresh=refresh-secret", "x-payment-signature": "payment-secret-value", "x-courier-signature": "courier-secret-value" },
    });
    const responseLog = sanitizeLoggedResponse({ headers: { "set-cookie": "tc_refresh=response-secret", "content-type": "application/json" } });
    const serialized = JSON.stringify({ requestLog, responseLog });

    expect(serialized).not.toContain("guest-secret");
    expect(serialized).not.toContain("access-secret");
    expect(serialized).not.toContain("refresh-secret");
    expect(serialized).not.toContain("response-secret");
    expect(serialized).not.toContain("payment-secret-value");
    expect(serialized).not.toContain("courier-secret-value");
    expect(serialized).toContain("safe=value");
  });

  it("keeps anonymous session refresh failures separate from password login throttling", async () => {
    const app = createApp();
    for (let attempt = 0; attempt < 21; attempt += 1) {
      await request(app).post("/api/v1/auth/refresh").expect(401);
    }

    const response = await request(app).post("/api/v1/auth/login").send({});
    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("pagination and authentication foundations", () => {
  it("calculates pagination metadata at boundaries", () => {
    expect(paginationMeta(41, 2, 20)).toEqual({ page: 2, limit: 20, total: 41, totalPages: 3, hasNextPage: true, hasPreviousPage: true });
    expect(paginationMeta(0, 1, 20)).toEqual({ page: 1, limit: 20, total: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false });
  });

  it("rejects missing and invalid bearer tokens", async () => {
    const app = express();
    app.get("/private", authenticate, (_request, response) => response.json({ success: true }));
    app.use(errorHandler);
    expect((await request(app).get("/private").expect(401)).body.error.code).toBe("AUTHENTICATION_REQUIRED");
    expect((await request(app).get("/private").set("Authorization", "Bearer invalid").expect(401)).body.error.code).toBe("INVALID_ACCESS_TOKEN");
    const noExpiry = jwt.sign({ role: "customer" }, env.JWT_ACCESS_SECRET, {
      subject: "507f1f77bcf86cd799439011", issuer: env.JWT_ISSUER, audience: env.JWT_AUDIENCE,
    });
    expect((await request(app).get("/private").set("Authorization", `Bearer ${noExpiry}`).expect(401)).body.error.code).toBe("INVALID_ACCESS_TOKEN");
  });

  it("denies a role without permission", async () => {
    const app = express();
    app.get("/admin", (request, _response, next) => { request.user = { id: "test", role: "customer", sessionId: "test", permissions: [] }; next(); }, authorize("admin"), (_request, response) => response.json({ success: true }));
    app.use(errorHandler);
    expect((await request(app).get("/admin").expect(403)).body.error.code).toBe("INSUFFICIENT_PERMISSIONS");
  });
});
