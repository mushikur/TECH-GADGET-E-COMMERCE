import type { QueryClient } from "@tanstack/react-query";

export const storefrontConfigKey = ["storefront-config"] as const;
export const storefrontChangeSignal = "storefront-customization-changed";

export function refreshStorefrontCustomization(client: QueryClient) {
  return Promise.all([
    client.invalidateQueries({ queryKey: storefrontConfigKey }),
    client.invalidateQueries({ queryKey: ["admin-platform", "settings"] }),
    client.invalidateQueries({ queryKey: ["admin-order"] }),
  ]);
}

export async function publishStorefrontCustomization(client: QueryClient) {
  const refresh = refreshStorefrontCustomization(client);
  try {
    window.localStorage.setItem(storefrontChangeSignal, crypto.randomUUID());
  } catch {
    // A browser can block storage. The active tab still refreshes from the API.
  }
  await refresh;
}
