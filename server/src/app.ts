import compression from "compression";
import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { readFile } from "node:fs/promises";
import { pinoHttp } from "pino-http";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

import { env } from "./config/env.js";
import { localMediaDirectory, localMediaEnabled, localMediaPath } from "./media/local-storage.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { apiRouter } from "./routes/index.js";
import { findProductSharePreview } from "./repositories/product.repository.js";
import { getStorefrontName } from "./services/storefront-config.service.js";
import { AppError } from "./utils/app-error.js";
import { logger } from "./utils/logger.js";

const redacted = "[REDACTED]";
const sensitiveQueryKeys = new Set(["token", "confirmationtoken"]);
const sensitiveRequestHeaders = new Set(["authorization", "cookie", "x-payment-signature", "x-courier-signature"]);
const htmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => htmlEntities[char]!);
const safeId = (value: unknown) => typeof value === "string" && /^[a-f0-9]{24}$/i.test(value) ? value.toLowerCase() : undefined;

function shareImageUrl(value?: string | null) {
  if (!value) return undefined;
  try {
    const url = new URL(value, env.CLIENT_ORIGIN);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : undefined;
  } catch {
    return undefined;
  }
}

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
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        mediaSrc: ["'self'", "https:"],
        upgradeInsecureRequests: env.NODE_ENV === "production" ? [] : null,
      },
    },
  }));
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
  app.use("/api/v1",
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
  if (localMediaEnabled) {
    app.use(localMediaPath, express.static(localMediaDirectory, {
      dotfiles: "deny", fallthrough: false, index: false, redirect: false, immutable: true, maxAge: "1y",
      setHeaders: (response) => { response.setHeader("Cross-Origin-Resource-Policy", "same-site"); },
    }));
  }
  if (env.SERVE_STOREFRONT) {
    const clientDist = fileURLToPath(new URL("../../client/dist/", import.meta.url));
    const sendStorefront: express.RequestHandler = async (request, response) => {
      const slug = /^\/products\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(request.path)?.[1];
      const preview = slug && slug.length <= 220 ? findProductSharePreview(slug, safeId(request.query.variant), safeId(request.query.photo)).catch((error: unknown) => {
        logger.warn({ err: error }, "Product share preview unavailable");
        return null;
      }) : null;
      const [html, siteName, product] = await Promise.all([readFile(join(clientDist, "index.html"), "utf8"), getStorefrontName(), preview]);
      const title = escapeHtml(siteName);
      const storefront = html.replace("<title>Storefront</title>", () => `<title>${title}</title>`);
      if (!product || !slug) {
        response.set("Cache-Control", "no-cache").type("html").send(storefront);
        return;
      }
      const url = new URL(`/products/${slug}`, env.CLIENT_ORIGIN);
      if (product.variantId) url.searchParams.set("variant", product.variantId);
      if (product.photoId) url.searchParams.set("photo", product.photoId);
      const image = shareImageUrl(product.image?.publicUrl);
      const properties = {
        "og:type": "website",
        "og:site_name": siteName,
        "og:title": product.name,
        "og:description": product.description.trim().slice(0, 240) || siteName,
        "og:url": url.href,
        ...(image ? { "og:image": image, "og:image:alt": product.image?.alt || product.name } : {}),
      };
      const tags = Object.entries(properties).map(([property, value]) => `<meta property="${property}" content="${escapeHtml(value)}" />`).join("\n");
      response.set("Cache-Control", "no-cache").type("html").send(storefront.replace("</head>", () => `${tags}\n</head>`));
    };
    app.use("/assets", express.static(join(clientDist, "assets"), { immutable: true, maxAge: "1y" }));
    app.get("/index.html", sendStorefront);
    app.use(express.static(clientDist, { index: false, maxAge: "1h" }));
    app.get("/{*path}", (request, response, next) => {
      if (/^\/api(?:\/|$)/i.test(request.path) || !request.accepts("html") || /\.[^/]+$/.test(request.path)) return next();
      return sendStorefront(request, response, next);
    });
  }
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

