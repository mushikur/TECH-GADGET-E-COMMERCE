import { adminRoles, userRoles, type AdminPermission, type UserRole } from "@tech-commerce/shared";
import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { Types } from "mongoose";

import { env } from "../config/env.js";
import { findActiveSession, findUserForAuthentication } from "../repositories/auth.repository.js";
import { AppError } from "../utils/app-error.js";
import { resolvePermissions } from "../utils/permissions.js";

export const authenticate: RequestHandler = async (request, _response, next) => {
  const authorization = request.header("authorization");
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];

  if (!token) {
    next(new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required."));
    return;
  }

  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
  } catch {
    next(new AppError(401, "INVALID_ACCESS_TOKEN", "The access token is invalid or expired."));
    return;
  }

  if (typeof payload === "string" || typeof payload.exp !== "number" || typeof payload.sub !== "string" || !Types.ObjectId.isValid(payload.sub)
    || typeof payload.sid !== "string" || !Types.ObjectId.isValid(payload.sid) || !Number.isInteger(payload.ver)
    || typeof payload.role !== "string" || !userRoles.includes(payload.role as UserRole)) {
    next(new AppError(401, "INVALID_ACCESS_TOKEN", "The access token is invalid or expired."));
    return;
  }

  try {
    const [user, session] = await Promise.all([
      findUserForAuthentication(payload.sub),
      findActiveSession(payload.sid, payload.sub),
    ]);
    if (!user || !session || user.status !== "active" || user.authVersion !== payload.ver) {
      next(new AppError(401, "ACCOUNT_UNAVAILABLE", "This account is unavailable."));
      return;
    }
    request.user = {
      id: String(user._id),
      role: user.role,
      sessionId: String(session._id),
      permissions: resolvePermissions(user.role, user.adminPermissions),
    };
    next();
  } catch (error) {
    next(error);
  }
};

export const authenticateOptional: RequestHandler = (request, response, next) => {
  if (!request.header("authorization")) {
    next();
    return;
  }
  void authenticate(request, response, next);
};

export function authorize(...roles: UserRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) {
      next(new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required."));
      return;
    }

    if (!roles.includes(request.user.role)) {
      next(new AppError(403, "INSUFFICIENT_PERMISSIONS", "You do not have permission to perform this action."));
      return;
    }

    next();
  };
}

export const authorizeAdmin = authorize(...adminRoles);

export function authorizePermission(...permissions: AdminPermission[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.user) {
      next(new AppError(401, "AUTHENTICATION_REQUIRED", "Authentication is required."));
      return;
    }
    if (!permissions.every((permission) => request.user?.permissions.includes(permission))) {
      next(new AppError(403, "INSUFFICIENT_PERMISSIONS", "You do not have permission to perform this action."));
      return;
    }
    next();
  };
}

