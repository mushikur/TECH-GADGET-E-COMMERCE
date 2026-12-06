import { createHash } from "node:crypto";

import sharp, { type Metadata } from "sharp";

import { AppError } from "../utils/app-error.js";
import type { MediaPurpose, PreparedMediaFile } from "./media-types.js";

const mimeByFormat = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif" } as const;
const minimums: Partial<Record<MediaPurpose, { width: number; height: number }>> = {
  product: { width: 320, height: 320 }, "product-gallery": { width: 320, height: 320 },
  "brand-logo": { width: 32, height: 16 }, category: { width: 320, height: 180 },
  hero: { width: 960, height: 360 }, banner: { width: 800, height: 240 }, promotion: { width: 640, height: 320 },
  homepage: { width: 640, height: 320 }, favicon: { width: 16, height: 16 },
};

export interface ProcessedImage {
  checksumSha256: string;
  sourceWidth: number;
  sourceHeight: number;
  files: PreparedMediaFile[];
}

export async function processUploadedImage(buffer: Buffer, declaredMimeType: string, purpose: MediaPurpose): Promise<ProcessedImage> {
  let metadata: Metadata;
  try {
    metadata = await sharp(buffer, { failOn: "warning", limitInputPixels: 100_000_000 }).metadata();
  } catch {
    throw new AppError(422, "INVALID_IMAGE_CONTENT", "The uploaded file is not a valid, decodable image.");
  }
  const format = (metadata.format === "heif" && metadata.compression === "av1" ? "avif" : metadata.format) as keyof typeof mimeByFormat | undefined;
  const detectedMimeType = format ? mimeByFormat[format] : undefined;
  if (!detectedMimeType || detectedMimeType !== declaredMimeType.toLowerCase()) {
    throw new AppError(422, "MEDIA_MIME_MISMATCH", "The file content does not match its declared MIME type.");
  }
  if (!metadata.width || !metadata.height || metadata.pages && metadata.pages > 1) {
    throw new AppError(422, "INVALID_IMAGE_DIMENSIONS", "Animated or dimensionless images are not supported.");
  }
  if (metadata.width > 10_000 || metadata.height > 10_000) throw new AppError(422, "IMAGE_DIMENSIONS_TOO_LARGE", "Image dimensions cannot exceed 10,000 pixels per side.");
  const minimum = minimums[purpose];
  if (minimum && (metadata.width < minimum.width || metadata.height < minimum.height)) {
    throw new AppError(422, "IMAGE_DIMENSIONS_TOO_SMALL", `${purpose} images must be at least ${minimum.width}×${minimum.height}px.`);
  }
  if (purpose === "favicon" && (metadata.width > 1_024 || metadata.height > 1_024)) throw new AppError(422, "FAVICON_DIMENSIONS_TOO_LARGE", "Favicons cannot exceed 1,024×1,024px.");

  const targets = [
    { key: "thumbnail", width: 240, webpQuality: 74, avifQuality: 44 },
    { key: "small", width: 640, webpQuality: 78, avifQuality: 48 },
    { key: "medium", width: 1_200, webpQuality: 80, avifQuality: 50 },
    { key: "large", width: 1_920, webpQuality: 82, avifQuality: 52 },
  ];
  const files: PreparedMediaFile[] = [];
  for (const target of targets) {
    const base = sharp(buffer, { failOn: "warning", limitInputPixels: 100_000_000 }).rotate().resize({ width: target.width, withoutEnlargement: true, fit: "inside" });
    const [webp, avif] = await Promise.all([
      base.clone().webp({ quality: target.webpQuality, effort: 4 }).toBuffer({ resolveWithObject: true }),
      base.clone().avif({ quality: target.avifQuality, effort: 4 }).toBuffer({ resolveWithObject: true }),
    ]);
    files.push(
      { key: `${target.key}-webp`, format: "webp", width: webp.info.width, height: webp.info.height, sizeBytes: webp.data.byteLength, contentType: "image/webp", buffer: webp.data },
      { key: `${target.key}-avif`, format: "avif", width: avif.info.width, height: avif.info.height, sizeBytes: avif.data.byteLength, contentType: "image/avif", buffer: avif.data },
    );
  }
  return { checksumSha256: createHash("sha256").update(buffer).digest("hex"), sourceWidth: metadata.width, sourceHeight: metadata.height, files };
}
