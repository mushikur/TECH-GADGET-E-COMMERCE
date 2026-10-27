import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app.js";
import { AuthSession, User, VerificationToken } from "../src/models/index.js";
import { takeTestAuthToken } from "../src/services/auth-delivery.service.js";
import { hashPassword, verifyPassword } from "../src/utils/password.js";

const uri = process.env.MONGODB_TEST_URI;
if (uri) {
  const parsed = new URL(uri);
  if (parsed.protocol !== "mongodb:" || !["127.0.0.1", "localhost"].includes(parsed.hostname) || !/test/i.test(parsed.pathname)) {
    throw new Error("MONGODB_TEST_URI must point to an isolated local test database.");
  }
}

const integration = uri ? describe : describe.skip;

integration("customer and admin authentication", () => {
  const suffix = randomUUID().slice(0, 8);
  const email = `auth-${suffix}@example.test`;
  const unknownEmail = `unknown-${suffix}@example.test`;
  const phoneSuffix = Number.parseInt(suffix, 16).toString().padStart(10, "0").slice(-8);
  const initialPhone = `+88017${phoneSuffix}`;
  const updatedPhone = `+88018${phoneSuffix}`;
  const originalPassword = "OrbitSecure123";
  const resetPassword = "NovaSecure456";
  const app = createApp();
  const customerAgent = request.agent(app);
  let accessToken = "";

  beforeAll(async () => {
    await mongoose.connect(uri!, { serverSelectionTimeoutMS: 5000 });
    await Promise.all([User.init(), AuthSession.init(), VerificationToken.init()]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
  });

  it("registers a customer with a non-plaintext password and creates a protected session", async () => {
    const response = await customerAgent.post("/api/v1/auth/register").send({ displayName: "Orbit Buyer", email, phone: initialPhone, password: originalPassword }).expect(201);
    expect(response.body.data.user).toMatchObject({ email, role: "customer", emailVerified: false, phoneVerified: false });
    expect(response.body.data).not.toHaveProperty("passwordHash");
    expect(response.headers["set-cookie"]?.[0]).toContain("HttpOnly");
    accessToken = response.body.data.accessToken as string;

    const stored = await User.findOne({ email }).select("+passwordHash");
    expect(stored?.passwordHash).toMatch(/^scrypt\$/);
    expect(stored?.passwordHash).not.toContain(originalPassword);
    expect(await verifyPassword(originalPassword, stored!.passwordHash!)).toBe(true);
    expect((await customerAgent.get("/api/v1/auth/profile").set("Authorization", `Bearer ${accessToken}`).expect(200)).body.data.displayName).toBe("Orbit Buyer");
  });

  it("rejects duplicate registration and invalid credentials consistently", async () => {
    expect((await request(app).post("/api/v1/auth/register").send({ displayName: "Duplicate", email, password: originalPassword }).expect(409)).body.error.code).toBe("ACCOUNT_EXISTS");
    const invalid = await request(app).post("/api/v1/auth/login").send({ email, password: "Incorrect123" }).expect(401);
    expect(invalid.body).toMatchObject({ message: "The email or password is incorrect.", error: { code: "INVALID_CREDENTIALS" } });
  });

  it("logs in, rotates refresh credentials, and invalidates the session on logout", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/v1/auth/login").send({ email, password: originalPassword }).expect(200);
    const firstAccess = login.body.data.accessToken as string;
    const refreshed = await agent.post("/api/v1/auth/refresh").expect(200);
    expect(refreshed.body.data.accessToken).not.toBe(firstAccess);
    await agent.post("/api/v1/auth/logout").expect(200);
    expect((await agent.get("/api/v1/auth/profile").set("Authorization", `Bearer ${refreshed.body.data.accessToken}`).expect(401)).body.error.code).toBe("ACCOUNT_UNAVAILABLE");
    await agent.post("/api/v1/auth/refresh").expect(401);
  });

  it("uses an enumeration-safe, one-time password reset flow", async () => {
    const existing = await request(app).post("/api/v1/auth/forgot-password").send({ email }).expect(202);
    const missing = await request(app).post("/api/v1/auth/forgot-password").send({ email: unknownEmail }).expect(202);
    expect(missing.body.message).toBe(existing.body.message);
    const token = takeTestAuthToken("password-reset", email);
    expect(token).toEqual(expect.any(String));
    await request(app).post("/api/v1/auth/reset-password").send({ token, password: resetPassword }).expect(200);
    await request(app).post("/api/v1/auth/reset-password").send({ token, password: "AgainSecure789" }).expect(400);
    await request(app).post("/api/v1/auth/login").send({ email, password: originalPassword }).expect(401);
    await request(app).post("/api/v1/auth/login").send({ email, password: resetPassword }).expect(200);
  });

  it("updates profile, verifies email and phone, and changes password", async () => {
    const agent = request.agent(app);
    const login = await agent.post("/api/v1/auth/login").send({ email, password: resetPassword }).expect(200);
    const token = login.body.data.accessToken as string;
    const profile = await agent.patch("/api/v1/auth/profile").set("Authorization", `Bearer ${token}`).send({ displayName: "Orbit Member", phone: updatedPhone }).expect(200);
    expect(profile.body.data).toMatchObject({ displayName: "Orbit Member", phoneVerified: false });

    await agent.post("/api/v1/auth/email/request-verification").set("Authorization", `Bearer ${token}`).expect(202);
    const emailToken = takeTestAuthToken("email-verification", email)!;
    expect((await request(app).post("/api/v1/auth/email/verify").send({ token: emailToken }).expect(200)).body.data.emailVerified).toBe(true);
    await agent.post("/api/v1/auth/phone/request-verification").set("Authorization", `Bearer ${token}`).expect(202);
    const phoneToken = takeTestAuthToken("phone-verification", updatedPhone)!;
    expect((await request(app).post("/api/v1/auth/phone/verify").send({ token: phoneToken }).expect(200)).body.data.phoneVerified).toBe(true);

    await agent.post("/api/v1/auth/change-password").set("Authorization", `Bearer ${token}`).send({ currentPassword: resetPassword, newPassword: "FinalSecure789" }).expect(200);
    await agent.get("/api/v1/auth/profile").set("Authorization", `Bearer ${token}`).expect(401);
  });

  it("protects admin routes and enforces extensible role permissions", async () => {
    const productEmail = `product-${suffix}@example.test`;
    await User.create({ displayName: "Product Manager", email: productEmail, passwordHash: await hashPassword("ManagerSecure123"), role: "product-manager", passwordChangedAt: new Date() });
    await request(app).post("/api/v1/auth/admin/login").send({ email, password: "FinalSecure789" }).expect(401);
    const admin = await request(app).post("/api/v1/auth/admin/login").send({ email: productEmail, password: "ManagerSecure123" }).expect(200);
    const adminToken = admin.body.data.accessToken as string;
    await request(app).get("/api/v1/admin/session").expect(401);
    await request(app).get("/api/v1/admin/session").set("Authorization", `Bearer ${adminToken}`).expect(200);
    await request(app).get("/api/v1/admin/products/access").set("Authorization", `Bearer ${adminToken}`).expect(200);
    expect((await request(app).get("/api/v1/admin/orders/access").set("Authorization", `Bearer ${adminToken}`).expect(403)).body.error.code).toBe("INSUFFICIENT_PERMISSIONS");
  });

  it("lets a Super Admin change login email and password without exposing or reusing credentials", async () => {
    const originalAdminEmail = `super-${suffix}@example.test`;
    const nextAdminEmail = `super-next-${suffix}@example.test`;
    const duplicateEmail = `duplicate-${suffix}@example.test`;
    const originalAdminPassword = "SuperSecure123";
    const nextAdminPassword = "SuperSecure456";
    await Promise.all([
      User.create({ displayName: "Super Admin", email: originalAdminEmail, passwordHash: await hashPassword(originalAdminPassword), role: "super-admin", passwordChangedAt: new Date() }),
      User.create({ displayName: "Existing User", email: duplicateEmail, passwordHash: await hashPassword("DuplicateSecure123"), role: "customer", passwordChangedAt: new Date() }),
    ]);
    const loginResponse = await request(app).post("/api/v1/auth/admin/login").send({ email: originalAdminEmail, password: originalAdminPassword }).expect(200);
    const token = loginResponse.body.data.accessToken as string;

    await request(app).patch("/api/v1/auth/admin/credentials").set("Authorization", `Bearer ${token}`).send({ currentPassword: "WrongSecure123", email: nextAdminEmail }).expect(400);
    expect((await request(app).patch("/api/v1/auth/admin/credentials").set("Authorization", `Bearer ${token}`).send({ currentPassword: originalAdminPassword, email: duplicateEmail }).expect(409)).body.error.code).toBe("EMAIL_EXISTS");
    await request(app).patch("/api/v1/auth/admin/credentials").set("Authorization", `Bearer ${token}`).send({ currentPassword: originalAdminPassword, email: nextAdminEmail, newPassword: nextAdminPassword }).expect(200);

    await request(app).get("/api/v1/auth/profile").set("Authorization", `Bearer ${token}`).expect(401);
    await request(app).post("/api/v1/auth/admin/login").send({ email: originalAdminEmail, password: originalAdminPassword }).expect(401);
    await request(app).post("/api/v1/auth/admin/login").send({ email: nextAdminEmail, password: nextAdminPassword }).expect(200);
    const stored = await User.findOne({ email: nextAdminEmail }).select("+passwordHash");
    expect(stored?.passwordHash).toMatch(/^scrypt\$/);
    expect(await verifyPassword(nextAdminPassword, stored!.passwordHash!)).toBe(true);
  });
});
