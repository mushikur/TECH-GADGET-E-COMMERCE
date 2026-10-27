import type { ApiResponse, HealthStatus } from "@tech-commerce/shared";
import { useQuery } from "@tanstack/react-query";

import { apiClient } from "@/services/api-client";

async function getHealth() {
  const response = await apiClient.get<ApiResponse<HealthStatus>>("/health");
  return response.data;
}

export function useHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: getHealth,
  });
}

