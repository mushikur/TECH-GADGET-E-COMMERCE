import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";

import type { UserRole } from "@tech-commerce/shared";
import { env } from "../config/env.js";

export function createOpaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function signAccessToken(userId: string, role: UserRole, sessionId: string, authVersion: number) {
  return jwt.sign({ role, sid: sessionId, ver: authVersion }, env.JWT_ACCESS_SECRET, {
    algorithm: "HS256",
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: `${env.JWT_ACCESS_TTL_MINUTES}m`,
    jwtid: randomUUID(),
  });
}
