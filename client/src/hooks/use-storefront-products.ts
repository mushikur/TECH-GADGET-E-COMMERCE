import { useQuery } from "@tanstack/react-query";

import { getStorefrontProducts } from "@/services/storefront-service";

export function useStorefrontProducts() {
  return useQuery({
    queryKey: ["storefront", "products"],
    queryFn: getStorefrontProducts,
    staleTime: 60_000,
    retry: 1,
  });
}
