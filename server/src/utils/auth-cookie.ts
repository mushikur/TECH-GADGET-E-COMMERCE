import type { Request, Response } from "express";

import { env } from "../config/env.js";

export const REFRESH_COOKIE_NAME = "tc_refresh";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/api/v1/auth",
  };
}

export function setRefreshCookie(response: Response, token: string) {
  response.cookie(REFRESH_COOKIE_NAME, token, {
    ...cookieOptions(),
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1_000,
  });
}

export function clearRefreshCookie(response: Response) {
  response.clearCookie(REFRESH_COOKIE_NAME, cookieOptions());
}

export function getRefreshCookie(request: Request) {
  const header = request.header("cookie");
  if (!header) return undefined;
  for (const cookie of header.split(";")) {
    const separator = cookie.indexOf("=");
    if (separator < 0) continue;
    const name = cookie.slice(0, separator).trim();
    if (name === REFRESH_COOKIE_NAME) return decodeURIComponent(cookie.slice(separator + 1));
  }
  return undefined;
}
