import { model, Schema } from "mongoose";

import { objectId, optionalText } from "./fields.js";

const authSessionSchema = new Schema({
  user: objectId("User"),
  refreshTokenHash: { type: String, required: true, unique: true, select: false },
  expiresAt: { type: Date, required: true },
  revokedAt: Date,
  userAgent: optionalText(500),
  ipHash: { type: String, maxlength: 64, select: false },
  lastUsedAt: { type: Date, required: true, default: Date.now },
}, { timestamps: true, strict: "throw" });
authSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
authSessionSchema.index({ user: 1, revokedAt: 1 });

const verificationTokenSchema = new Schema({
  user: objectId("User"),
  purpose: { type: String, required: true, enum: ["password-reset", "email-verification", "phone-verification"] },
  tokenHash: { type: String, required: true, unique: true, select: false },
  target: { type: String, required: true, trim: true, maxlength: 254 },
  expiresAt: { type: Date, required: true },
  consumedAt: Date,
}, { timestamps: true, strict: "throw" });
verificationTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
verificationTokenSchema.index({ user: 1, purpose: 1, consumedAt: 1 });

export const AuthSession = model("AuthSession", authSessionSchema);
export const VerificationToken = model("VerificationToken", verificationTokenSchema);
