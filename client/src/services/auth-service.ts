import type { ApiResponse, AuthResult, AuthUser } from "@tech-commerce/shared";

import { apiClient, refreshAuthSession, setAccessToken } from "./api-client";

function dataOf<T>(response: ApiResponse<T>): T {
  if (!response.success) throw new Error(response.message);
  return response.data;
}

async function acceptAuth(request: Promise<{ data: ApiResponse<AuthResult> }>) {
  const result = dataOf((await request).data);
  setAccessToken(result.accessToken);
  return result.user;
}

export const authService = {
  register: (input: { displayName: string; email: string; phone?: string | undefined; password: string }) =>
    acceptAuth(apiClient.post("/auth/register", input)),
  login: (input: { email: string; password: string }, admin = false) =>
    acceptAuth(apiClient.post(admin ? "/auth/admin/login" : "/auth/login", input)),
  async refresh() { return (await refreshAuthSession()).user; },
  async logout(admin = false) {
    try { await apiClient.post(admin ? "/auth/admin/logout" : "/auth/logout"); }
    finally { setAccessToken(null); }
  },
  async forgotPassword(email: string) {
    return (await apiClient.post<ApiResponse<null>>("/auth/forgot-password", { email })).data;
  },
  async resetPassword(token: string, password: string) {
    const response = await apiClient.post<ApiResponse<null>>("/auth/reset-password", { token, password });
    setAccessToken(null);
    return response.data;
  },
  async profile() {
    return dataOf((await apiClient.get<ApiResponse<AuthUser>>("/auth/profile")).data);
  },
  async updateProfile(input: { displayName?: string; phone?: string }) {
    return dataOf((await apiClient.patch<ApiResponse<AuthUser>>("/auth/profile", input)).data);
  },
  async changePassword(currentPassword: string, newPassword: string) {
    await apiClient.post("/auth/change-password", { currentPassword, newPassword });
    setAccessToken(null);
  },
  async changeAdminCredentials(input: { currentPassword: string; email?: string; newPassword?: string }) {
    await apiClient.patch("/auth/admin/credentials", input);
    setAccessToken(null);
  },
};
