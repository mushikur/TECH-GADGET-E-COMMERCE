import type { ApiSuccess } from "@tech-commerce/shared";
import type { Response } from "express";

export function sendSuccess<T>(response: Response, data: T, message: string, options: { status?: number; meta?: Record<string, unknown> } = {}) {
  const payload: ApiSuccess<T> = {
    success: true,
    message,
    data,
    ...(options.meta ? { meta: options.meta } : {}),
  };
  return response.status(options.status ?? 200).json(payload);
}
