import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { v2 as cloudinary } from "cloudinary";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";
import { localMediaEnabled, LocalMediaStorageAdapter } from "./local-storage.js";
import type { MediaStorageAdapter, StoreImageInput, StoredMediaFile } from "./media-types.js";

const cleanSegment = (value: string) => value.replace(/[^a-z0-9-]/gi, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase();
const objectKey = (input: StoreImageInput, file: StoreImageInput["files"][number]) => `${cleanSegment(input.purpose)}/${input.assetId}/v${input.version}/${file.key}.${file.format}`;

class S3MediaStorageAdapter implements MediaStorageAdapter {
  public readonly provider = "s3";
  private readonly client: S3Client;
  public constructor() {
    this.client = new S3Client({
      endpoint: env.S3_ENDPOINT!, region: env.S3_REGION, forcePathStyle: env.S3_FORCE_PATH_STYLE,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
    });
  }
  public async storeImage(input: StoreImageInput): Promise<StoredMediaFile[]> {
    const stored: StoredMediaFile[] = [];
    try {
      for (const file of input.files) {
        const storageKey = objectKey(input, file);
        await this.client.send(new PutObjectCommand({ Bucket: env.S3_BUCKET!, Key: storageKey, Body: file.buffer, ContentType: file.contentType, CacheControl: "public, max-age=31536000, immutable", Metadata: { assetId: input.assetId, purpose: input.purpose, variant: file.key } }));
        stored.push({ key: file.key, format: file.format, width: file.width, height: file.height, sizeBytes: file.sizeBytes, storageKey, publicUrl: `${env.S3_PUBLIC_BASE_URL}/${storageKey.split("/").map(encodeURIComponent).join("/")}` });
      }
      return stored;
    } catch (error) {
      await this.deleteObjects(stored.map((file) => file.storageKey)).catch(() => undefined);
      throw error;
    }
  }
  public async deleteObjects(storageKeys: string[]) {
    if (!storageKeys.length) return;
    await this.client.send(new DeleteObjectsCommand({ Bucket: env.S3_BUCKET!, Delete: { Quiet: true, Objects: storageKeys.map((Key) => ({ Key })) } }));
  }
}

class CloudinaryMediaStorageAdapter implements MediaStorageAdapter {
  public readonly provider = "cloudinary";
  public constructor() { cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME!, api_key: env.CLOUDINARY_API_KEY!, api_secret: env.CLOUDINARY_API_SECRET!, secure: true }); }
  private upload(buffer: Buffer, publicId: string) {
    return new Promise<{ public_id: string; secure_url: string }>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ public_id: publicId, resource_type: "image", overwrite: false, invalidate: false }, (error, result) => error || !result ? reject(error ?? new Error("Cloudinary upload failed.")) : resolve(result));
      stream.end(buffer);
    });
  }
  public async storeImage(input: StoreImageInput): Promise<StoredMediaFile[]> {
    const completed: StoredMediaFile[] = [];
    try {
      for (const file of input.files) {
        const storageKey = `${env.CLOUDINARY_FOLDER}/${objectKey(input, file).replace(/\.[^.]+$/, "")}`;
        const stored = await this.upload(file.buffer, storageKey);
        completed.push({ key: file.key, format: file.format, width: file.width, height: file.height, sizeBytes: file.sizeBytes, storageKey: stored.public_id, publicUrl: stored.secure_url });
      }
      return completed;
    } catch (error) {
      await this.deleteObjects(completed.map((file) => file.storageKey)).catch(() => undefined);
      throw error;
    }
  }
  public async deleteObjects(storageKeys: string[]) {
    if (!storageKeys.length) return;
    await cloudinary.api.delete_resources(storageKeys, { resource_type: "image", type: "upload", invalidate: true });
  }
}

class TestMediaStorageAdapter implements MediaStorageAdapter {
  public readonly provider = "test";
  public readonly objects = new Set<string>();
  public async storeImage(input: StoreImageInput): Promise<StoredMediaFile[]> {
    return input.files.map((file) => {
      const storageKey = objectKey(input, file); this.objects.add(storageKey);
      return { key: file.key, format: file.format, width: file.width, height: file.height, sizeBytes: file.sizeBytes, storageKey, publicUrl: `https://media.example.test/${storageKey}` };
    });
  }
  public async deleteObjects(storageKeys: string[]) { storageKeys.forEach((key) => this.objects.delete(key)); }
}

const testAdapter = new TestMediaStorageAdapter();
export function mediaStorage(provider?: string): MediaStorageAdapter {
  if (localMediaEnabled && (provider === undefined || provider === "local")) return new LocalMediaStorageAdapter();
  const selected = provider ?? (env.NODE_ENV === "test" && env.MEDIA_STORAGE_PROVIDER === "unconfigured" ? "test" : env.MEDIA_STORAGE_PROVIDER);
  if (selected === "cloudinary") return new CloudinaryMediaStorageAdapter();
  if (selected === "s3") return new S3MediaStorageAdapter();
  if (selected === "test" && env.NODE_ENV === "test") return testAdapter;
  throw new AppError(503, "MEDIA_STORAGE_UNAVAILABLE", "Media storage is not configured.");
}
