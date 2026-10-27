import { findAdminCheckoutSettings, findPaymentProviderConfigurations, saveAdminCheckoutSettings } from "../repositories/admin-checkout-settings.repository.js";
import { clearProviderCredentials, replaceProviderCredentials } from "./payment-credentials.service.js";
import type { CheckoutSettingsInput } from "../validators/admin-checkout-settings.validator.js";

type PaymentMethod = CheckoutSettingsInput["paymentMethods"][number];

const persistedMethod = (method: PaymentMethod) => ({
  code: method.code, label: method.label, kind: method.kind, active: method.active, feeType: method.feeType,
  feeValue: method.feeValue, ...(method.maximumCharge != null ? { maximumCharge: method.maximumCharge } : {}),
  ...(method.instructions ? { instructions: method.instructions } : {}),
  mode: method.mode ?? (method.code === "cash-on-delivery" ? "not-applicable" : "demo"),
  minimumAmount: method.minimumAmount, ...(method.maximumAmount != null ? { maximumAmount: method.maximumAmount } : {}),
});

const defaults: PaymentMethod[] = [
  { code: "cash-on-delivery", label: "Cash on Delivery", kind: "cash-on-delivery", active: true, feeType: "fixed", feeValue: 0, mode: "not-applicable", minimumAmount: 0 },
  { code: "bkash", label: "bKash", kind: "manual-wallet", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
  { code: "nagad", label: "Nagad", kind: "manual-wallet", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
  { code: "sslcommerz", label: "Card / SSLCommerz", kind: "gateway", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
  { code: "other-gateway", label: "Other gateway", kind: "gateway", active: false, feeType: "fixed", feeValue: 0, mode: "demo", minimumAmount: 0 },
];

function normalize(checkout?: { guestCheckoutEnabled?: boolean; paymentMethods?: PaymentMethod[] }, configuredProviders = new Set<string>()) {
  const configuredMethods = new Map((checkout?.paymentMethods ?? []).map((method) => [method.code, method]));
  return {
    guestCheckoutEnabled: checkout?.guestCheckoutEnabled ?? true,
    paymentMethods: defaults.map((fallback) => {
      const method = configuredMethods.get(fallback.code);
      if (!method) return { ...fallback, credentialsConfigured: configuredProviders.has(fallback.code) };
      return { ...fallback, ...persistedMethod(method), credentialsConfigured: configuredProviders.has(fallback.code) };
    }),
  };
}

export async function getAdminCheckoutSettings() {
  const [settings, providerConfigurations] = await Promise.all([findAdminCheckoutSettings(), findPaymentProviderConfigurations()]);
  const configured = new Set(providerConfigurations.filter((provider) => provider.credentialsConfigured).map((provider) => provider.provider));
  return normalize(settings?.checkout as unknown as Parameters<typeof normalize>[0], configured);
}

export async function updateAdminCheckoutSettings(input: CheckoutSettingsInput) {
  for (const method of input.paymentMethods) {
    if (method.code === "cash-on-delivery") continue;
    if (method.clearCredentials) await clearProviderCredentials(method.code);
    else if (method.credentials && Object.keys(method.credentials).length) await replaceProviderCredentials(method.code, method.credentials);
  }
  await saveAdminCheckoutSettings({
    guestCheckoutEnabled: input.guestCheckoutEnabled,
    paymentMethods: input.paymentMethods.map(persistedMethod),
  });
  return getAdminCheckoutSettings();
}

