import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

import { env } from "../config/env.js";
import { findPaymentProviderConfigurationForCredentials, savePaymentProviderCredentials } from "../repositories/admin-checkout-settings.repository.js";
import { AppError } from "../utils/app-error.js";

const key = createHash("sha256").update(`payment-config:${env.PAYMENT_CONFIG_SECRET ?? env.JWT_ACCESS_SECRET}`).digest();

type ProviderCode = "bkash" | "nagad" | "sslcommerz" | "other-gateway";

export async function replaceProviderCredentials(provider: ProviderCode, credentials: Record<string, string>) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(credentials), "utf8"), cipher.final()]);
  await savePaymentProviderCredentials(provider, {
    encryptedCredentials: encrypted.toString("base64"), credentialIv: iv.toString("base64"),
    credentialTag: cipher.getAuthTag().toString("base64"), credentialsConfigured: true,
  });
}

export async function clearProviderCredentials(provider: ProviderCode) {
  await savePaymentProviderCredentials(provider, { credentialsConfigured: false });
}

export async function readProviderCredentials(provider: ProviderCode) {
  const record = await findPaymentProviderConfigurationForCredentials(provider);
  if (!record?.credentialsConfigured || !record.encryptedCredentials || !record.credentialIv || !record.credentialTag) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(record.credentialIv, "base64"));
    decipher.setAuthTag(Buffer.from(record.credentialTag, "base64"));
    const plain = Buffer.concat([decipher.update(Buffer.from(record.encryptedCredentials, "base64")), decipher.final()]).toString("utf8");
    return JSON.parse(plain) as Record<string, string>;
  } catch {
    throw new AppError(503, "PAYMENT_CREDENTIALS_UNAVAILABLE", "Payment provider credentials could not be read safely.");
  }
}
