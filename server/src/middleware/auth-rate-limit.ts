import rateLimit from "express-rate-limit";

import { AppError } from "../utils/app-error.js";

export const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1_000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_request, _response, next) => next(new AppError(429, "AUTH_RATE_LIMITED", "Too many authentication attempts. Please try again later.")),
});

export const refreshRateLimit = rateLimit({
  windowMs: 15 * 60 * 1_000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) => next(new AppError(429, "REFRESH_RATE_LIMITED", "Too many session refresh attempts. Please try again later.")),
});

export const recoveryRateLimit = rateLimit({
  windowMs: 60 * 60 * 1_000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_request, _response, next) => next(new AppError(429, "RECOVERY_RATE_LIMITED", "Too many recovery requests. Please try again later.")),
});
