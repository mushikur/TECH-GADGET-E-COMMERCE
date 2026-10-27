import type { ApiSuccess } from "@tech-commerce/shared";

import type { PaymentMethodCode, PaymentMethodOption } from "@/services/cart-service";
import { apiClient } from "@/services/api-client";

export interface PaymentMethodConfiguration extends Omit<PaymentMethodOption, "instructions"> {
  code: PaymentMethodCode;
  active: boolean;
  feeType: "fixed" | "percent";
  feeValue: number;
  maximumCharge?: number | undefined;
  instructions?: string | undefined;
  minimumAmount: number;
  maximumAmount?: number | undefined;
  credentialsConfigured?: boolean | undefined;
  credentials?: Record<string, string> | undefined;
  clearCredentials?: boolean | undefined;
}

export interface CheckoutSettings {
  guestCheckoutEnabled: boolean;
  paymentMethods: PaymentMethodConfiguration[];
}

const data = (response: { data: ApiSuccess<CheckoutSettings> }) => response.data.data;

export const adminCheckoutSettingsService = {
  async get() { return data(await apiClient.get<ApiSuccess<CheckoutSettings>>("/admin/settings/checkout")); },
  async update(settings: CheckoutSettings) {
    const payload = { ...settings, paymentMethods: settings.paymentMethods.map((method) => {
      const credentials = method.credentials ? Object.fromEntries(Object.entries(method.credentials).filter(([, value]) => value.trim())) : undefined;
      return { ...method, credentials: credentials && Object.keys(credentials).length ? credentials : undefined };
    }) };
    return data(await apiClient.patch<ApiSuccess<CheckoutSettings>>("/admin/settings/checkout", payload));
  },
};

