import type { ApiResponse, AuthResult } from "@tech-commerce/shared";
import axios, { type InternalAxiosRequestConfig } from "axios";

import { appConfig } from "@/config/app";

export const apiClient = axios.create({
  baseURL: appConfig.apiUrl,
  timeout: 10_000,
  withCredentials: true,
});

let accessToken: string | null = null;
let refreshPromise: Promise<AuthResult> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

apiClient.interceptors.request.use((request) => {
  if (accessToken) {
    request.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (request.data instanceof FormData) {
    request.headers.delete("Content-Type");
  }

  return request;
});

const refreshClient = axios.create({ baseURL: appConfig.apiUrl, timeout: 10_000, withCredentials: true });

export function refreshAuthSession() {
  refreshPromise ??= refreshClient.post<ApiResponse<AuthResult>>("/auth/refresh").then(({ data }) => {
    if (!data.success) throw new Error(data.message);
    setAccessToken(data.data.accessToken);
    return data.data;
  }).catch((error: unknown) => {
    setAccessToken(null);
    throw error;
  }).finally(() => { refreshPromise = null; });
  return refreshPromise;
}

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) throw error;
  const config = error.config as InternalAxiosRequestConfig & { _authRetry?: boolean };
  if (config._authRetry || config.url?.includes("/auth/")) throw error;
  config._authRetry = true;
  const refreshed = await refreshAuthSession().catch(() => null);
  if (!refreshed) throw error;
  config.headers.Authorization = `Bearer ${refreshed.accessToken}`;
  return apiClient(config);
});

