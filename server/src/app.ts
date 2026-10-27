import compression from "compression";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { pinoHttp } from "pino-http";

import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRouter } from "./routes/index.js";
import { AppError } from "./utils/app-error.js";
import { logger } from "./utils/logger.js";

const redacted = "[REDACTED]";
const sensitiveQueryKeys = new Set(["token", "confirmationtoken"]);
const sensitiveRequestHeaders = new Set(["authorization", "cookie", "x-payment-signature", "x-courier-signature"]);

function redactHeaders(headers: unknown, sensitiveHeaders: Set<string>) {
  if (!headers || typeof headers !== "object") return headers;
  return Object.fromEntries(Object.entries(headers).map(([key, value]) => [key, sensitiveHeaders.has(key.toLowerCase()) ? redacted : value]));
}

function sanitizeUrl(value: unknown) {
  if (typeof value !== "string") return value;
  const separator = value.indexOf("?");
  if (separator < 0) return value;
  const path = value.slice(0, separator);
  const query = new URLSearchParams(value.slice(separator + 1));
  for (const key of [...query.keys()]) if (sensitiveQueryKeys.has(key.toLowerCase())) query.set(key, redacted);
  const serialized = query.toString();
  return serialized ? `${path}?${serialized}` : path;
}

export function sanitizeLoggedRequest(request: Record<string, unknown>) {
  const query = request.query && typeof request.query === "object"
    ? Object.fromEntries(Object.entries(request.query).map(([key, value]) => [key, sensitiveQueryKeys.has(key.toLowerCase()) ? redacted : value]))
    : request.query;
  return { ...request, url: sanitizeUrl(request.url), query, headers: redactHeaders(request.headers, sensitiveRequestHeaders) };
}

export function sanitizeLoggedResponse(response: Record<string, unknown>) {
  return { ...response, headers: redactHeaders(response.headers, new Set(["set-cookie"])) };
}

export function createApp() {
  const app = express();
  const allowedOrigins = (env.CORS_ORIGINS ?? env.CLIENT_ORIGIN).split(",").map((origin) => origin.trim());

  if (env.TRUST_PROXY) {
    app.set("trust proxy", 1);
  }

  app.disable("x-powered-by");
  app.use(pinoHttp({ logger, serializers: { req: sanitizeLoggedRequest, res: sanitizeLoggedResponse } }));
  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) callback(null, true);
        else callback(new AppError(403, "CORS_ORIGIN_DENIED", "This origin is not allowed."));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    }),
  );
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1_000,
      limit: 300,
      standardHeaders: "draft-8",
      legacyHeaders: false,
      handler: (_request, _response, next) => next(new AppError(429, "RATE_LIMITED", "Too many requests. Please try again later.")),
    }),
  );
  app.use(compression());
  app.use(express.json({
    limit: "1mb",
    verify: (request, _response, buffer) => {
      (request as unknown as { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    },
  }));
  app.use(express.urlencoded({ extended: false, limit: "1mb" }));

  app.use("/api/v1", apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

