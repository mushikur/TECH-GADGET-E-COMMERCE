import type { QueryClient } from "@tanstack/react-query";

export function refreshCatalog(client: QueryClient) {
  return Promise.all([
    ["admin-products"], ["admin-dashboard"], ["storefront", "products"], ["catalog"],
    ["product-detail"], ["related-products"], ["purchase-options"], ["cart"], ["checkout-quote"],
  ].map((queryKey) => client.invalidateQueries({ queryKey })));
}
