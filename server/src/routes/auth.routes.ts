import { Router } from "express";

import {
  changeCurrentAdminCredentials, changeCurrentPassword, editProfile, forgotPassword, loginAdmin, loginCustomer, logoutCurrent, profile, refresh,
  register, requestEmailVerification, requestPhoneVerification, resetPasswordWithToken, verifyEmail, verifyPhone,
} from "../controllers/auth.controller.js";
import { authenticate, authorizePermission } from "../middleware/auth.js";
import { authRateLimit, recoveryRateLimit, refreshRateLimit } from "../middleware/auth-rate-limit.js";
import { validateRequest } from "../middleware/validate-request.js";
import {
  adminCredentialsSchema, changePasswordSchema, forgotPasswordSchema, loginSchema, profileUpdateSchema, registerSchema, tokenPasswordSchema, tokenSchema,
} from "../validators/auth.validator.js";

export const authRouter = Router();

authRouter.post("/register", authRateLimit, validateRequest({ body: registerSchema }), register);
authRouter.post("/login", authRateLimit, validateRequest({ body: loginSchema }), loginCustomer);
authRouter.post("/admin/login", authRateLimit, validateRequest({ body: loginSchema }), loginAdmin);
authRouter.post("/refresh", refreshRateLimit, refresh);
authRouter.post("/logout", logoutCurrent);
authRouter.post("/admin/logout", logoutCurrent);
authRouter.post("/forgot-password", recoveryRateLimit, validateRequest({ body: forgotPasswordSchema }), forgotPassword);
authRouter.post("/reset-password", recoveryRateLimit, validateRequest({ body: tokenPasswordSchema }), resetPasswordWithToken);
authRouter.get("/profile", authenticate, profile);
authRouter.patch("/profile", authenticate, validateRequest({ body: profileUpdateSchema }), editProfile);
authRouter.post("/change-password", authenticate, authRateLimit, validateRequest({ body: changePasswordSchema }), changeCurrentPassword);
authRouter.patch("/admin/credentials", authenticate, authorizePermission("settings:manage"), authRateLimit, validateRequest({ body: adminCredentialsSchema }), changeCurrentAdminCredentials);
authRouter.post("/email/request-verification", authenticate, recoveryRateLimit, requestEmailVerification);
authRouter.post("/email/verify", recoveryRateLimit, validateRequest({ body: tokenSchema }), verifyEmail);
authRouter.post("/phone/request-verification", authenticate, recoveryRateLimit, requestPhoneVerification);
authRouter.post("/phone/verify", recoveryRateLimit, validateRequest({ body: tokenSchema }), verifyPhone);
