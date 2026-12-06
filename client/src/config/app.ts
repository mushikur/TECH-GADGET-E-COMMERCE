import { DEFAULT_STORE_NAME } from "@tech-commerce/shared";

export const appConfig = {
  name: DEFAULT_STORE_NAME,
  apiUrl: import.meta.env.VITE_API_URL?.trim() || "/api/v1",
} as const;

