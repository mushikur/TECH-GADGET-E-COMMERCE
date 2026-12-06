import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { env } from "../config/env.js";
import type { MediaStorageAdapter, StoreImageInput, StoredMediaFile } from "./media-types.js";

export const localMediaPath = "/uploaded-media";
export const localMediaDirectory = fileURLToPath(new URL("../../../.data/media/", import.meta.url));
export const localMediaEnabled = env.NODE_ENV === "development" && env.MEDIA_STORAGE_PROVIDER === "unconfigured";
export const isLocalImageKey = (key: string) => /^[a-z][a-z-]*\/[a-f\d]{24}\/v[1-9]\d*\/[a-z-]+\.(webp|avif)$/.test(key);

function localFile(storageKey: string) {
  // Only generated image keys are eligible for reads, writes, or deletion.
  if (!isLocalImageKey(storageKey)) {
    throw new Error("Invalid local image key.");
  }
  return join(localMediaDirectory, storageKey);
}

export const readLocalMediaFile = (storageKey: string) => readFile(localFile(storageKey));

export function localMediaPublicUrl(storageKey: string) {
  const origin = new URL(env.CLIENT_ORIGIN);
  if (!env.SERVE_STOREFRONT) origin.port = String(env.PORT);
  return new URL(`${localMediaPath}/${storageKey}`, origin).href;
}

export class LocalMediaStorageAdapter implements MediaStorageAdapter {
  public readonly provider = "local";

  public async storeImage(input: StoreImageInput) {
    const stored: StoredMediaFile[] = [];
    try {
      for (const { key, format, width, height, sizeBytes, buffer } of input.files) {
        const storageKey = `${input.purpose}/${input.assetId}/v${input.version}/${key}.${format}`;
        const path = localFile(storageKey);
        await mkdir(dirname(path), { recursive: true });
        await writeFile(path, buffer, { flag: "wx" });
        stored.push({ key, format, width, height, sizeBytes, storageKey, publicUrl: localMediaPublicUrl(storageKey) });
      }
      return stored;
    } catch (error) {
      await this.deleteObjects(stored.map(({ storageKey }) => storageKey)).catch(() => undefined);
      throw error;
    }
  }

  public async deleteObjects(storageKeys: string[]) {
    await Promise.all(storageKeys.map((storageKey) => rm(localFile(storageKey), { force: true })));
  }
}
