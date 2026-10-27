import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { env } from "../config/env.js";
import { findCourierConfigurationForCredentials, saveCourierCredentials } from "../repositories/courier.repository.js";
import { AppError } from "../utils/app-error.js";
import type { CourierProviderCode } from "../validators/courier.validator.js";

const key = createHash("sha256").update(`courier-config:${env.COURIER_CONFIG_SECRET ?? env.JWT_ACCESS_SECRET}`).digest();

export async function replaceCourierCredentials(provider: CourierProviderCode, credentials: Record<string, string>) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(credentials), "utf8"), cipher.final()]);
  await saveCourierCredentials(provider, {
    encryptedCredentials: encrypted.toString("base64"), credentialIv: iv.toString("base64"),
    credentialTag: cipher.getAuthTag().toString("base64"), credentialsConfigured: true,
  });
}

export const clearCourierCredentials = (provider: CourierProviderCode) => saveCourierCredentials(provider, { credentialsConfigured: false });

export async function readCourierCredentials(provider: CourierProviderCode) {
  const record = await findCourierConfigurationForCredentials(provider);
  if (!record?.credentialsConfigured || !record.encryptedCredentials || !record.credentialIv || !record.credentialTag) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(record.credentialIv, "base64"));
    decipher.setAuthTag(Buffer.from(record.credentialTag, "base64"));
    const plain = Buffer.concat([decipher.update(Buffer.from(record.encryptedCredentials, "base64")), decipher.final()]).toString("utf8");
    return JSON.parse(plain) as Record<string, string>;
  } catch {
    throw new AppError(503, "COURIER_CREDENTIALS_UNAVAILABLE", "Courier credentials could not be read safely.");
  }
}

