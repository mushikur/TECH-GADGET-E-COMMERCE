import type { Request, RequestHandler } from "express";

import {
  changeAdminCredentials, changePassword, getProfile, login, logout, refreshSession, registerCustomer, requestPasswordReset,
  requestVerification, resetPassword, updateProfile, verifyContact,
} from "../services/auth.service.js";
import { clearRefreshCookie, getRefreshCookie, setRefreshCookie } from "../utils/auth-cookie.js";
import { sendSuccess } from "../utils/api-response.js";
import type {
  AdminCredentialsInput, ChangePasswordInput, ForgotPasswordInput, LoginInput, ProfileUpdateInput, RegisterInput, TokenInput, TokenPasswordInput,
} from "../validators/auth.validator.js";

const metadata = (request: Request) => ({ ip: request.ip, userAgent: request.header("user-agent") });

export const register: RequestHandler = async (request, response) => {
  const { result, refreshToken } = await registerCustomer(request.validated?.body as RegisterInput, metadata(request).ip, metadata(request).userAgent);
  setRefreshCookie(response, refreshToken);
  sendSuccess(response, result, "Account created.", { status: 201 });
};

function loginHandler(scope: "customer" | "admin"): RequestHandler {
  return async (request, response) => {
    const { result, refreshToken } = await login(request.validated?.body as LoginInput, scope, metadata(request).ip, metadata(request).userAgent);
    setRefreshCookie(response, refreshToken);
    sendSuccess(response, result, "Signed in successfully.");
  };
}

export const loginCustomer = loginHandler("customer");
export const loginAdmin = loginHandler("admin");

export const refresh: RequestHandler = async (request, response) => {
  const { result, refreshToken } = await refreshSession(getRefreshCookie(request), metadata(request).ip, metadata(request).userAgent);
  setRefreshCookie(response, refreshToken);
  sendSuccess(response, result, "Session refreshed.");
};

export const logoutCurrent: RequestHandler = async (request, response) => {
  await logout(getRefreshCookie(request));
  clearRefreshCookie(response);
  sendSuccess(response, null, "Signed out successfully.");
};

export const forgotPassword: RequestHandler = async (request, response) => {
  await requestPasswordReset((request.validated?.body as ForgotPasswordInput).email);
  sendSuccess(response, null, "If an eligible account exists, password reset instructions will be sent.", { status: 202 });
};

export const resetPasswordWithToken: RequestHandler = async (request, response) => {
  const { token, password } = request.validated?.body as TokenPasswordInput;
  await resetPassword(token, password);
  clearRefreshCookie(response);
  sendSuccess(response, null, "Password reset successfully.");
};

export const profile: RequestHandler = async (request, response) => {
  sendSuccess(response, await getProfile(request.user!.id), "Profile retrieved.");
};

export const editProfile: RequestHandler = async (request, response) => {
  sendSuccess(response, await updateProfile(request.user!.id, request.validated?.body as ProfileUpdateInput), "Profile updated.");
};

export const changeCurrentPassword: RequestHandler = async (request, response) => {
  const { currentPassword, newPassword } = request.validated?.body as ChangePasswordInput;
  await changePassword(request.user!.id, currentPassword, newPassword);
  clearRefreshCookie(response);
  sendSuccess(response, null, "Password changed. Sign in again on your devices.");
};

export const changeCurrentAdminCredentials: RequestHandler = async (request, response) => {
  const user = await changeAdminCredentials(request.user!.id, request.validated?.body as AdminCredentialsInput);
  clearRefreshCookie(response);
  sendSuccess(response, user, "Admin credentials changed. Sign in again with the new credentials.");
};

function requestVerificationHandler(purpose: "email-verification" | "phone-verification"): RequestHandler {
  return async (request, response) => {
    await requestVerification(request.user!.id, purpose);
    sendSuccess(response, null, "If verification is required, instructions will be sent.", { status: 202 });
  };
}

function verifyContactHandler(purpose: "email-verification" | "phone-verification"): RequestHandler {
  return async (request, response) => {
    const user = await verifyContact((request.validated?.body as TokenInput).token, purpose);
    sendSuccess(response, user, "Contact verified.");
  };
}

export const requestEmailVerification = requestVerificationHandler("email-verification");
export const verifyEmail = verifyContactHandler("email-verification");
export const requestPhoneVerification = requestVerificationHandler("phone-verification");
export const verifyPhone = verifyContactHandler("phone-verification");
