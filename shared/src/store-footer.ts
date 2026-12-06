export const storeSocialPlatforms = {
  facebook: "Facebook",
  instagram: "Instagram",
  youtube: "YouTube",
  tiktok: "TikTok",
} as const;

export type StoreSocialPlatform = keyof typeof storeSocialPlatforms;
export const storeSocialKeys = Object.keys(storeSocialPlatforms) as StoreSocialPlatform[];

export interface StoreFooterSettings {
  email?: string | null;
  address?: string | null;
  details?: string | null;
  socialLinks?: Partial<Record<StoreSocialPlatform, string | null>>;
}

const platformHosts: Record<StoreSocialPlatform, readonly string[]> = {
  facebook: ["facebook.com", "fb.com"],
  instagram: ["instagram.com"],
  youtube: ["youtube.com", "youtu.be"],
  tiktok: ["tiktok.com"],
};

export function isStoreSocialUrl(platform: StoreSocialPlatform, value: string) {
  if (!/^https:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      platformHosts[platform].some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}
