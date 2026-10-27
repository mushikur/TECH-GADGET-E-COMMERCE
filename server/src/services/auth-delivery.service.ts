import { env } from "../config/env.js";
import { logger } from "../utils/logger.js";

export type AuthTokenPurpose = "password-reset" | "email-verification" | "phone-verification";

interface AuthTokenDelivery {
  purpose: AuthTokenPurpose;
  target: string;
  token: string;
  expiresAt: Date;
}

const testOutbox = new Map<string, string>();

export async function deliverAuthToken(delivery: AuthTokenDelivery) {
  if (env.NODE_ENV === "test") {
    testOutbox.set(`${delivery.purpose}:${delivery.target}`, delivery.token);
    return;
  }

  // Phase 05 defines the secure delivery boundary. A later provider adapter sends the token.
  logger.info({ purpose: delivery.purpose, expiresAt: delivery.expiresAt }, "Authentication token delivery requested");
}

export function takeTestAuthToken(purpose: AuthTokenPurpose, target: string) {
  if (env.NODE_ENV !== "test") return undefined;
  const key = `${purpose}:${target}`;
  const token = testOutbox.get(key);
  testOutbox.delete(key);
  return token;
}
