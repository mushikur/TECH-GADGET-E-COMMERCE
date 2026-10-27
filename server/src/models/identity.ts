import { userRoles } from "@tech-commerce/shared";
import { model, Schema } from "mongoose";

import { addressSchema, objectId, optionalText, phonePattern, requiredText } from "./fields.js";

const customerProfileSchema = new Schema({
  marketingConsent: { type: Boolean, default: false },
  addresses: { type: [addressSchema], default: [] },
}, { _id: false, strict: "throw" });

const userSchema = new Schema({
  displayName: requiredText(120),
  email: { type: String, trim: true, lowercase: true, maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  phone: { type: String, trim: true, match: phonePattern },
  passwordHash: { type: String, select: false, minlength: 20 },
  role: { type: String, required: true, enum: userRoles, default: "customer" },
  status: { type: String, required: true, enum: ["active", "disabled"], default: "active" },
  customerProfile: { type: customerProfileSchema, default: () => ({}) },
  adminPermissions: { type: [String], default: [] },
  avatar: objectId("MediaAsset", false),
  lastLoginAt: Date,
  passwordChangedAt: Date,
  emailVerifiedAt: Date,
  phoneVerifiedAt: Date,
  authVersion: { type: Number, required: true, min: 0, default: 0, select: false },
  failedLoginAttempts: { type: Number, required: true, min: 0, default: 0, select: false },
  loginLockedUntil: { type: Date, select: false },
  notes: optionalText(1000),
}, { timestamps: true, strict: "throw", optimisticConcurrency: true });

userSchema.pre("validate", function () {
  if (!this.email && !this.phone) this.invalidate("email", "Email or phone is required.");
  if (this.role === "customer" && this.adminPermissions.length) this.invalidate("adminPermissions", "Customer accounts cannot have admin permissions.");
});

userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
userSchema.index({ role: 1, status: 1, createdAt: -1 });

export const User = model("User", userSchema);
