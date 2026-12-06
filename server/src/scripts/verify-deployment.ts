import { randomBytes } from "node:crypto";

import mongoose from "mongoose";
import sharp from "sharp";

import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { mediaStorage } from "../media/storage-adapters.js";
import { Product, SiteSettings } from "../models/index.js";

let stage = "configuration";

async function verify() {
  const databaseOnly = process.argv.includes("--database-only");
  if (!databaseOnly && env.MEDIA_STORAGE_PROVIDER === "unconfigured") {
    console.error("Set MEDIA_STORAGE_PROVIDER to cloudinary or s3 for the full deployment check.");
    process.exitCode = 1;
    return;
  }

  stage = "MongoDB connection and checkout transaction";
  await connectToDatabase();
  const session = await mongoose.startSession();
  try {
    // Execute a read in a transaction against the configured application's database.
    await session.withTransaction(() => SiteSettings.findOne({ key: "main" }).select("_id").session(session).lean().exec());
  } finally {
    await session.endSession();
  }
  const products = await Product.countDocuments({ status: "active", deletedAt: null });
  console.info(`MongoDB connected and accepted a transaction. Active products: ${products}.`);
  if (databaseOnly) return;

  stage = "cloud storage upload";
  const adapter = mediaStorage();
  const buffer = await sharp({ create: { width: 32, height: 16, channels: 3, background: "#e5f2fb" } }).webp().toBuffer();
  const files = await adapter.storeImage({
    assetId: randomBytes(12).toString("hex"), purpose: "general", version: 1,
    files: [{ key: "deployment-probe", format: "webp", width: 32, height: 16, sizeBytes: buffer.length, contentType: "image/webp", buffer }],
  });
  try {
    stage = "cloud public image access";
    const url = files[0]?.publicUrl;
    if (!url || new URL(url).protocol !== "https:") throw new Error("Expected a public HTTPS image URL.");
    const response = await fetch(url, { method: "HEAD", redirect: "error", signal: AbortSignal.timeout(10_000) });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) throw new Error("Image was not publicly reachable.");
  } finally {
    await adapter.deleteObjects(files.map(({ storageKey }) => storageKey));
  }
  console.info(`${adapter.provider} passed upload, public access, and cleanup checks.`);
}

verify().catch(() => {
  console.error(`Deployment check failed during ${stage}. Check connectivity, permissions, and environment settings.`);
  process.exitCode = 1;
}).finally(disconnectFromDatabase);
