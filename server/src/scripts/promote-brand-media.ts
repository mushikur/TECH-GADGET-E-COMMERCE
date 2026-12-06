import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { env } from "../config/env.js";
import { readLocalMediaFile } from "../media/local-storage.js";
import { MediaAsset, SiteSettings } from "../models/index.js";
import { replaceMedia } from "../services/admin-platform.service.js";

async function main() {
  const apply = process.argv.includes("--apply");
  if (apply && env.MEDIA_STORAGE_PROVIDER === "unconfigured") {
    throw new Error("Configure Cloudinary or S3 before applying the migration.");
  }

  await connectToDatabase();
  const settings = await SiteSettings.findOne({ key: "main" }).select("logo favicon").lean();
  const references = [...new Set([settings?.logo, settings?.favicon].filter(Boolean).map(String))];
  const localImages = await MediaAsset.find({ _id: { $in: references }, storageProvider: "local", status: "ready", kind: "image" }).lean();
  console.info(`${localImages.length} local logo or favicon asset(s) to migrate.`);
  if (!localImages.length) return;

  // Read all source images before writing anything to cloud storage.
  const inputs = await Promise.all(localImages.map(async (asset) => {
    try {
      return { asset, buffer: await readLocalMediaFile(asset.storageKey) };
    } catch {
      throw new Error(`The original file for asset ${asset._id} is missing from .data/media. Restore it before applying.`);
    }
  }));
  if (!apply) {
    console.info("Source files are available. Run again with --apply to copy them to cloud storage.");
    return;
  }

  for (const { asset, buffer } of inputs) {
    const purpose = String(asset._id) === String(settings?.logo) ? "brand-logo" : "favicon";
    await replaceMedia(String(asset._id), { buffer, mimetype: asset.mimeType, originalname: asset.originalName ?? `${purpose}.webp` }, { purpose });
    console.info(`Published ${purpose} from cloud storage.`);
  }
}

main().catch((error: unknown) => {
  // Never print connection strings or provider credentials in release logs.
  const message = error instanceof Error ? error.message : "";
  if (message.startsWith("The original file") || message.startsWith("Configure Cloudinary")) console.error(message);
  else console.error("Brand media migration failed. Check database access and cloud storage credentials.");
  process.exitCode = 1;
}).finally(disconnectFromDatabase);
