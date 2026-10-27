import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { User } from "../models/index.js";
import { hashPassword } from "../utils/password.js";
import { isAdminRole } from "../utils/permissions.js";

async function main() {
  if (!env.ADMIN_BOOTSTRAP_EMAIL || !env.ADMIN_BOOTSTRAP_PASSWORD) {
    throw new Error("Set ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD before running the admin bootstrap command.");
  }
  await connectToDatabase();
  const existing = await User.findOne({ email: env.ADMIN_BOOTSTRAP_EMAIL });
  if (existing) {
    if (!isAdminRole(existing.role)) throw new Error("The bootstrap email belongs to a customer account. Choose another email.");
    console.info("Admin bootstrap skipped: an admin account with that email already exists.");
    return;
  }
  await User.create({
    displayName: env.ADMIN_BOOTSTRAP_NAME,
    email: env.ADMIN_BOOTSTRAP_EMAIL,
    passwordHash: await hashPassword(env.ADMIN_BOOTSTRAP_PASSWORD),
    passwordChangedAt: new Date(),
    emailVerifiedAt: new Date(),
    role: "super-admin",
    status: "active",
  });
  console.info("Super Admin created. The password was hashed and was not logged.");
}

main().catch((error: unknown) => {
  console.error("Admin bootstrap failed.", error instanceof Error ? error.message : "Unexpected error");
  process.exitCode = 1;
}).finally(async () => {
  await disconnectFromDatabase();
});
