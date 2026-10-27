import type { RequestHandler } from "express";
import { ZodError, type ZodType } from "zod";

import { AppError } from "../utils/app-error.js";

interface RequestSchemas {
  body?: ZodType;
  params?: ZodType;
  query?: ZodType;
}

export function validateRequest(schemas: RequestSchemas): RequestHandler {
  return async (request, _response, next) => {
    try {
      const validated: NonNullable<typeof request.validated> = {};

      if (schemas.body) validated.body = await schemas.body.parseAsync(request.body);
      if (schemas.params) validated.params = await schemas.params.parseAsync(request.params);
      if (schemas.query) validated.query = await schemas.query.parseAsync(request.query);

      request.validated = validated;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const details = error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        }));
        next(new AppError(422, "VALIDATION_ERROR", "Request validation failed.", details));
        return;
      }

      next(error);
    }
  };
}

