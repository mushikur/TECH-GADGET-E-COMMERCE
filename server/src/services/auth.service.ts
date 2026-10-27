import { createHmac } from "node:crypto";
import type { AuthResult, AuthUser, UserRole } from "@tech-commerce/shared";
import { Types } from "mongoose";

import { env } from "../config/env.js";
import { AuthSession, User, VerificationToken } from "../models/index.js";
import { consumeVerificationToken, findUserForLogin, revokeUserSessions } from "../repositories/auth.repository.js";
import { AppError } from "../utils/app-error.js";
import { createOpaqueToken, hashToken, signAccessToken } from "../utils/auth-token.js";
import { hashPassword, performDummyPasswordCheck, verifyPassword } from "../utils/password.js";
import { isAdminRole } from "../utils/permissions.js";
import { deliverAuthToken, type AuthTokenPurpose } from "./auth-delivery.service.js";

const GENERIC_LOGIN_ERROR = "The email or password is incorrect.";
const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1_000;

type LoginScope = "customer" | "admin";

interface SessionUser {
  _id: Types.ObjectId;
  displayName: string;
  email?: string | null | undefined;
  phone?: string | null | undefined;
  role: UserRole;
  authVersion: number;
  emailVerifiedAt?: Date | null | undefined;
  phoneVerifiedAt?: Date | null | undefined;
}

function publicUser(user: Omit<SessionUser, "authVersion">): AuthUser {
  return {
    id: String(user._id),
    displayName: user.displayName,
    ...(user.email ? { email: user.email } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    role: user.role,
    emailVerified: Boolean(user.emailVerifiedAt),
    phoneVerified: Boolean(user.phoneVerifiedAt),
  };
}

function sessionMetadata(ip: string | undefined, userAgent: string | undefined) {
  return {
    ...(userAgent ? { userAgent: userAgent.slice(0, 500) } : {}),
    ...(ip ? { ipHash: createHmac("sha256", env.JWT_ACCESS_SECRET).update(ip).digest("hex") } : {}),
  };
}

async function issueSession(user: SessionUser, ip?: string, userAgent?: string) {
  const refreshToken = createOpaqueToken();
  const session = await AuthSession.create({
    user: user._id,
    refreshTokenHash: hashToken(refreshToken),
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1_000),
    ...sessionMetadata(ip, userAgent),
  });
  const accessToken = signAccessToken(String(user._id), user.role, String(session._id), user.authVersion);
  const result: AuthResult = { accessToken, expiresInSeconds: env.JWT_ACCESS_TTL_MINUTES * 60, user: publicUser(user) };
  return { result, refreshToken };
}

export async function registerCustomer(input: { displayName: string; email: string; phone?: string | undefined; password: string }, ip?: string, userAgent?: string) {
  const passwordHash = await hashPassword(input.password);
  let user;
  try {
    user = await User.create({
      displayName: input.displayName,
      email: input.email,
      ...(input.phone ? { phone: input.phone } : {}),
      passwordHash,
      role: "customer",
      passwordChangedAt: new Date(),
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new AppError(409, "ACCOUNT_EXISTS", "An account with that email or phone already exists.");
    }
    throw error;
  }
  return issueSession(user, ip, userAgent);
}

export async function login(input: { email: string; password: string }, scope: LoginScope, ip?: string, userAgent?: string) {
  const user = await findUserForLogin(input.email);
  if (!user?.passwordHash) {
    await performDummyPasswordCheck(input.password);
    throw new AppError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  if (user.loginLockedUntil && user.loginLockedUntil > new Date()) {
    await performDummyPasswordCheck(input.password);
    throw new AppError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  const scopeAllowed = scope === "admin" ? isAdminRole(user.role) : user.role === "customer";
  if (!valid || !scopeAllowed || user.status !== "active") {
    const attempts = user.failedLoginAttempts + 1;
    await User.updateOne({ _id: user._id }, {
      $set: {
        failedLoginAttempts: attempts >= MAX_FAILED_LOGINS ? 0 : attempts,
        ...(attempts >= MAX_FAILED_LOGINS ? { loginLockedUntil: new Date(Date.now() + LOCK_DURATION_MS) } : {}),
      },
    });
    throw new AppError(401, "INVALID_CREDENTIALS", GENERIC_LOGIN_ERROR);
  }

  user.failedLoginAttempts = 0;
  user.loginLockedUntil = null;
  user.lastLoginAt = new Date();
  await user.save();
  return issueSession(user, ip, userAgent);
}

export async function refreshSession(rawRefreshToken: string | undefined, ip?: string, userAgent?: string) {
  if (!rawRefreshToken) throw new AppError(401, "INVALID_REFRESH_TOKEN", "The session is invalid or expired.");
  const currentHash = hashToken(rawRefreshToken);
  const replacement = createOpaqueToken();
  const session = await AuthSession.findOneAndUpdate(
    { refreshTokenHash: currentHash, revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { refreshTokenHash: hashToken(replacement), lastUsedAt: new Date(), ...sessionMetadata(ip, userAgent) } },
    { returnDocument: "after" },
  );
  if (!session) throw new AppError(401, "INVALID_REFRESH_TOKEN", "The session is invalid or expired.");
  const user = await User.findById(session.user).select("+authVersion");
  if (!user || user.status !== "active") {
    session.revokedAt = new Date();
    await session.save();
    throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is unavailable.");
  }
  const result: AuthResult = {
    accessToken: signAccessToken(String(user._id), user.role, String(session._id), user.authVersion),
    expiresInSeconds: env.JWT_ACCESS_TTL_MINUTES * 60,
    user: publicUser(user),
  };
  return { result, refreshToken: replacement };
}

export async function logout(rawRefreshToken: string | undefined) {
  if (rawRefreshToken) await AuthSession.updateOne({ refreshTokenHash: hashToken(rawRefreshToken), revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function getProfile(userId: string) {
  const user = await User.findById(userId).lean();
  if (!user || user.status !== "active") throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is unavailable.");
  return publicUser(user);
}

export async function updateProfile(userId: string, input: { displayName?: string | undefined; phone?: string | undefined }) {
  const user = await User.findById(userId);
  if (!user || user.status !== "active") throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is unavailable.");
  if (input.displayName !== undefined) user.displayName = input.displayName;
  if (input.phone !== undefined && input.phone !== user.phone) {
    user.phone = input.phone;
    user.phoneVerifiedAt = null;
  }
  try {
    await user.save();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) throw new AppError(409, "PHONE_EXISTS", "That phone number is already in use.");
    throw error;
  }
  return publicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(userId).select("+passwordHash +authVersion");
  if (!user?.passwordHash || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(400, "CURRENT_PASSWORD_INVALID", "The current password is incorrect.");
  }
  if (await verifyPassword(newPassword, user.passwordHash)) throw new AppError(422, "PASSWORD_UNCHANGED", "Choose a different password.");
  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  user.authVersion += 1;
  await user.save();
  await revokeUserSessions(String(user._id));
}

export async function changeAdminCredentials(userId: string, input: { currentPassword: string; email?: string | undefined; newPassword?: string | undefined }) {
  const user = await User.findById(userId).select("+passwordHash +authVersion");
  if (!user?.passwordHash || !isAdminRole(user.role)) throw new AppError(403, "INSUFFICIENT_PERMISSIONS", "You do not have permission to perform this action.");
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) throw new AppError(400, "CURRENT_PASSWORD_INVALID", "The current password is incorrect.");

  const emailChanged = input.email !== undefined && input.email !== user.email;
  const passwordChanged = input.newPassword !== undefined && !(await verifyPassword(input.newPassword, user.passwordHash));
  if (input.newPassword !== undefined && !passwordChanged) throw new AppError(422, "PASSWORD_UNCHANGED", "Choose a different password.");
  if (!emailChanged && !passwordChanged) throw new AppError(422, "CREDENTIALS_UNCHANGED", "Choose a different email or password.");

  if (emailChanged && input.email) {
    user.email = input.email;
    user.emailVerifiedAt = null;
  }
  if (passwordChanged && input.newPassword) {
    user.passwordHash = await hashPassword(input.newPassword);
    user.passwordChangedAt = new Date();
  }
  user.authVersion += 1;
  try {
    await user.save();
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) throw new AppError(409, "EMAIL_EXISTS", "That email address is already in use.");
    throw error;
  }
  await revokeUserSessions(String(user._id));
  return publicUser(user);
}

async function createVerificationToken(userId: Types.ObjectId, purpose: AuthTokenPurpose, target: string, ttlMinutes: number) {
  const now = new Date();
  await VerificationToken.updateMany({ user: userId, purpose, consumedAt: null }, { $set: { consumedAt: now } });
  const token = createOpaqueToken();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1_000);
  await VerificationToken.create({ user: userId, purpose, target, tokenHash: hashToken(token), expiresAt });
  await deliverAuthToken({ purpose, target, token, expiresAt });
}

export async function requestPasswordReset(email: string) {
  const user = await User.findOne({ email, status: "active" }).lean();
  if (user?.email) await createVerificationToken(user._id, "password-reset", user.email, env.RESET_TOKEN_TTL_MINUTES);
  else await performDummyPasswordCheck(createOpaqueToken());
}

export async function resetPassword(token: string, newPassword: string) {
  const record = await consumeVerificationToken(hashToken(token), "password-reset");
  if (!record) throw new AppError(400, "RESET_TOKEN_INVALID", "The reset token is invalid or expired.");
  const passwordHash = await hashPassword(newPassword);
  const user = await User.findByIdAndUpdate(record.user, {
    $set: { passwordHash, passwordChangedAt: new Date(), failedLoginAttempts: 0 },
    $unset: { loginLockedUntil: 1 },
    $inc: { authVersion: 1 },
  }, { returnDocument: "after" });
  if (!user) throw new AppError(400, "RESET_TOKEN_INVALID", "The reset token is invalid or expired.");
  await revokeUserSessions(String(user._id));
}

export async function requestVerification(userId: string, purpose: "email-verification" | "phone-verification") {
  const user = await User.findById(userId);
  if (!user || user.status !== "active") throw new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is unavailable.");
  const target = purpose === "email-verification" ? user.email : user.phone;
  const alreadyVerified = purpose === "email-verification" ? user.emailVerifiedAt : user.phoneVerifiedAt;
  if (!target || alreadyVerified) return;
  await createVerificationToken(user._id, purpose, target, env.VERIFICATION_TOKEN_TTL_MINUTES);
}

export async function verifyContact(token: string, purpose: "email-verification" | "phone-verification") {
  const record = await consumeVerificationToken(hashToken(token), purpose);
  if (!record) throw new AppError(400, "VERIFICATION_TOKEN_INVALID", "The verification token is invalid or expired.");
  const targetField = purpose === "email-verification" ? "email" : "phone";
  const verifiedField = purpose === "email-verification" ? "emailVerifiedAt" : "phoneVerifiedAt";
  const user = await User.findOneAndUpdate(
    { _id: record.user, [targetField]: record.target, status: "active" },
    { $set: { [verifiedField]: new Date() } },
    { returnDocument: "after" },
  );
  if (!user) throw new AppError(400, "VERIFICATION_TOKEN_INVALID", "The verification token is invalid or expired.");
  return publicUser(user);
}
