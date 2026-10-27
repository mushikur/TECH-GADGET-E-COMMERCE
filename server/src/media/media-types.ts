export const mediaPurposes = ["product", "product-gallery", "brand-logo", "category", "hero", "banner", "promotion", "homepage", "favicon", "general"] as const;
export type MediaPurpose = (typeof mediaPurposes)[number];

export interface PreparedMediaFile {
  key: string;
  format: "webp" | "avif";
  width: number;
  height: number;
  sizeBytes: number;
  contentType: "image/webp" | "image/avif";
  buffer: Buffer;
}

export interface StoredMediaFile extends Omit<PreparedMediaFile, "buffer" | "contentType"> {
  storageKey: string;
  publicUrl: string;
}

export interface StoreImageInput {
  assetId: string;
  purpose: MediaPurpose;
  version: number;
  files: PreparedMediaFile[];
}

export interface MediaStorageAdapter {
  readonly provider: string;
  storeImage(input: StoreImageInput): Promise<StoredMediaFile[]>;
  deleteObjects(storageKeys: string[]): Promise<void>;
}
