export const appConfig = {
  name: import.meta.env.VITE_APP_NAME?.trim() || "NEXORA",
  apiUrl: import.meta.env.VITE_API_URL?.trim() || "http://localhost:4000/api/v1",
} as const;

