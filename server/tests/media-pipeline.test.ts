import sharp from "sharp";
import { describe, expect, it } from "vitest";

import { processUploadedImage } from "../src/media/image-pipeline.js";

describe("media image pipeline", () => {
  it("creates responsive WebP and AVIF variants from verified image bytes", async () => {
    const source = await sharp({ create: { width: 1_280, height: 960, channels: 3, background: "#e98152" } }).jpeg().toBuffer();
    const result = await processUploadedImage(source, "image/jpeg", "product");
    expect(result.checksumSha256).toMatch(/^[0-9a-f]{64}$/);
    expect(result.files).toHaveLength(8);
    expect(new Set(result.files.map((file) => file.format))).toEqual(new Set(["webp", "avif"]));
    expect(result.files.find((file) => file.key === "thumbnail-webp")?.width).toBe(240);
  });

  it("rejects spoofed MIME types and purpose-specific undersized images", async () => {
    const png = await sharp({ create: { width: 200, height: 200, channels: 3, background: "#111111" } }).png().toBuffer();
    await expect(processUploadedImage(png, "image/jpeg", "general")).rejects.toMatchObject({ code: "MEDIA_MIME_MISMATCH" });
    await expect(processUploadedImage(png, "image/png", "hero")).rejects.toMatchObject({ code: "IMAGE_DIMENSIONS_TOO_SMALL" });
  });

  it("accepts AVIF logos decoded by Sharp as HEIF with AV1 compression", async () => {
    const source = await sharp({ create: { width: 96, height: 32, channels: 4, background: "#226699" } }).avif().toBuffer();
    const result = await processUploadedImage(source, "image/avif", "brand-logo");
    expect(result.files).toHaveLength(8);
    await expect(processUploadedImage(source, "image/png", "brand-logo")).rejects.toMatchObject({ code: "MEDIA_MIME_MISMATCH" });
  });
});
