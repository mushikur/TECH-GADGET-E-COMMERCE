import type { ErrorRequestHandler, RequestHandler } from "express";
import mongoose from "mongoose";
import multer from "multer";

import { AppError } from "../utils/app-error.js";
import { logger } from "../utils/logger.js";

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new AppError(404, "ROUTE_NOT_FOUND", "The requested API route was not found."));
};

function normalizeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") return new AppError(413, "MEDIA_TOO_LARGE", "The media file exceeds the configured upload limit.");
    return new AppError(400, "MEDIA_UPLOAD_ERROR", "The media upload could not be accepted.", [{ ...(error.field ? { field: error.field } : {}), message: error.message }]);
  }
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((issue) => ({ field: issue.path, message: issue.message }));
    return new AppError(422, "VALIDATION_ERROR", "Request validation failed.", details);
  }
  if (error instanceof mongoose.Error.CastError) {
    return new AppError(400, "INVALID_IDENTIFIER", "An identifier is invalid.", [{ field: error.path, message: "Invalid value." }]);
  }
  if (error && typeof error === "object" && "code" in error && error.code === 11000) {
    return new AppError(409, "DUPLICATE_VALUE", "A record with this value already exists.");
  }
  if (error && typeof error === "object" && "type" in error) {
    if (error.type === "entity.parse.failed") return new AppError(400, "MALFORMED_JSON", "Request JSON is malformed.");
    if (error.type === "entity.too.large") return new AppError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  }
  return new AppError(500, "INTERNAL_SERVER_ERROR", "An unexpected server error occurred.");
}

export const errorHandler: ErrorRequestHandler = (error, request, response, next) => {
  void next;
  const normalizedError = normalizeError(error);

  if (normalizedError.statusCode >= 500) {
    logger.error(
      {
        err: error,
        method: request.method,
        path: request.originalUrl,
      },
      "Unhandled request error",
    );
  }

  response.status(normalizedError.statusCode).json({
    success: false,
    message: normalizedError.message,
    error: {
      code: normalizedError.code,
      ...(normalizedError.details ? { details: normalizedError.details } : {}),
    },
  });
};

