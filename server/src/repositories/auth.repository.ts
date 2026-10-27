import { AuthSession, User, VerificationToken } from "../models/index.js";
import type { AuthTokenPurpose } from "../services/auth-delivery.service.js";

export function findUserForLogin(email: string) {
  return User.findOne({ email }).select("+passwordHash +failedLoginAttempts +loginLockedUntil +authVersion");
}

export function findUserForAuthentication(userId: string) {
  return User.findById(userId).select("role status adminPermissions +authVersion").lean();
}

export function findActiveSession(sessionId: string, userId: string) {
  return AuthSession.findOne({ _id: sessionId, user: userId, revokedAt: null, expiresAt: { $gt: new Date() } }).select("_id").lean();
}

export function revokeUserSessions(userId: string, at = new Date()) {
  return AuthSession.updateMany({ user: userId, revokedAt: null }, { $set: { revokedAt: at } });
}

export function consumeVerificationToken(tokenHash: string, purpose: AuthTokenPurpose, at = new Date()) {
  return VerificationToken.findOneAndUpdate(
    { tokenHash, purpose, consumedAt: null, expiresAt: { $gt: at } },
    { $set: { consumedAt: at } },
    { returnDocument: "before" },
  );
}
