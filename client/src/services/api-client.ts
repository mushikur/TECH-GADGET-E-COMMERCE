import axios, { type InternalAxiosRequestConfig } from "axios";

import { appConfig } from "@/config/app";

export const apiClient = axios.create({
  baseURL: appConfig.apiUrl,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 10_000,
  withCredentials: true,
});

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

apiClient.interceptors.request.use((request) => {
  if (accessToken) {
    request.headers.Authorization = `Bearer ${accessToken}`;
  }

  return request;
});

const refreshClient = axios.create({ baseURL: appConfig.apiUrl, timeout: 10_000, withCredentials: true });

apiClient.interceptors.response.use(undefined, async (error: unknown) => {
  if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) throw error;
  const config = error.config as InternalAxiosRequestConfig & { _authRetry?: boolean };
  if (config._authRetry || config.url?.includes("/auth/")) throw error;
  config._authRetry = true;
  refreshPromise ??= refreshClient.post("/auth/refresh").then((response) => {
    const token = response.data?.data?.accessToken as string | undefined;
    setAccessToken(token ?? null);
    return token ?? null;
  }).catch(() => {
    setAccessToken(null);
    return null;
  }).finally(() => { refreshPromise = null; });
  const token = await refreshPromise;
  if (!token) throw error;
  config.headers.Authorization = `Bearer ${token}`;
  return apiClient(config);
});

