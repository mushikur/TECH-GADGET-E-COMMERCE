import { DEFAULT_STORE_NAME } from "@tech-commerce/shared";

import { SiteSettings } from "../models/experience.js";
import { PaymentProviderConfiguration } from "../models/fulfillment.js";
import type { CheckoutSettingsInput } from "../validators/admin-checkout-settings.validator.js";

export const findAdminCheckoutSettings = () => SiteSettings.findOne({ key: "main" }).select("checkout").lean();

export const saveAdminCheckoutSettings = (checkout: CheckoutSettingsInput) => SiteSettings.findOneAndUpdate(
  { key: "main" },
  { $set: { checkout }, $setOnInsert: { siteName: DEFAULT_STORE_NAME } },
  { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
).select("checkout").lean();

export const findPaymentProviderConfigurations = () => PaymentProviderConfiguration.find({}).lean();
type ProviderCode = "bkash" | "nagad" | "sslcommerz" | "other-gateway";
export const findPaymentProviderConfigurationForCredentials = (provider: ProviderCode) => PaymentProviderConfiguration.findOne({ provider }).select("+encryptedCredentials +credentialIv +credentialTag").lean() as unknown as Promise<{ credentialsConfigured: boolean; encryptedCredentials?: string; credentialIv?: string; credentialTag?: string } | null>;
export const savePaymentProviderCredentials = (provider: ProviderCode, fields: { encryptedCredentials?: string; credentialIv?: string; credentialTag?: string; credentialsConfigured: boolean }) => PaymentProviderConfiguration.findOneAndUpdate(
  { provider } as never,
  fields.credentialsConfigured
    ? { $set: fields }
    : { $set: { credentialsConfigured: false }, $unset: { encryptedCredentials: 1, credentialIv: 1, credentialTag: 1 } },
  { upsert: true, returnDocument: "after", runValidators: true, setDefaultsOnInsert: true },
);

