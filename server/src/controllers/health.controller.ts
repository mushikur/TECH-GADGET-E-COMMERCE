import type { HealthStatus } from "@tech-commerce/shared";
import type { RequestHandler } from "express";
import mongoose from "mongoose";

import { env } from "../config/env.js";
import { sendSuccess } from "../utils/api-response.js";

const databaseStatuses: Record<number, HealthStatus["database"]> = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export const getHealth: RequestHandler = (_request, response) => {
  const database = databaseStatuses[mongoose.connection.readyState] ?? "disconnected";
  const healthy = database === "connected";
  const payload: HealthStatus = {
    status: healthy ? "healthy" : "degraded",
    database,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  };

  response.setHeader("Cache-Control", "no-store");
  sendSuccess(response, payload, healthy ? "API is healthy." : "API database is unavailable.", { status: healthy ? 200 : 503 });
};

