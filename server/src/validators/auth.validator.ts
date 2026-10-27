import { z } from "zod";

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const phone = z.string().trim().regex(/^\+[1-9]\d{7,14}$/, "Use an international phone number, for example +8801…");
const password = z.string().min(10).max(128)
  .regex(/[A-Za-z]/, "Password must include a letter.")
  .regex(/\d/, "Password must include a number.");

export const registerSchema = z.object({
  displayName: z.string().trim().min(2).max(120),
  email,
  phone: phone.optional(),
  password,
}).strict();

export const loginSchema = z.object({ email, password: z.string().min(1).max(128) }).strict();
export const forgotPasswordSchema = z.object({ email }).strict();
export const tokenPasswordSchema = z.object({ token: z.string().min(32).max(200), password }).strict();
export const tokenSchema = z.object({ token: z.string().min(32).max(200) }).strict();
export const profileUpdateSchema = z.object({ displayName: z.string().trim().min(2).max(120).optional(), phone: phone.optional() }).strict()
  .refine((value) => Object.keys(value).length > 0, "At least one profile field is required.");
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(128), newPassword: password }).strict();
export const adminCredentialsSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  email: email.optional(),
  newPassword: password.optional(),
}).strict().refine((value) => value.email !== undefined || value.newPassword !== undefined, {
  message: "Provide a new admin email or password.",
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type TokenPasswordInput = z.infer<typeof tokenPasswordSchema>;
export type TokenInput = z.infer<typeof tokenSchema>;
export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type AdminCredentialsInput = z.infer<typeof adminCredentialsSchema>;
