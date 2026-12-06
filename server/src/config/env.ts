import "dotenv/config";
import { randomBytes } from "node:crypto";
import { z } from "zod";

const booleanFromString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const optionalUrl = z.string().url().optional().transform((value) => value?.replace(/\/$/, ""));
const ianaTimezone = z.string().trim().min(1).default("Asia/Dhaka").refine((value) => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return true; } catch { return false; }
}, "Must be a valid IANA timezone.");

const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().max(65_535).default(4000),
  MONGODB_URI: z.string().min(1).default("mongodb://127.0.0.1:27017/tech-commerce"),
  CLIENT_ORIGIN: z.string().url().default("http://localhost:5173"),
  APP_TIMEZONE: ianaTimezone,
  CORS_ORIGINS: z.string().optional().transform((value) => value?.trim() || undefined),
  JWT_ACCESS_SECRET: z.string().min(32).default(randomBytes(32).toString("hex")),
  PAYMENT_CONFIG_SECRET: z.string().min(32).optional(),
  COURIER_CONFIG_SECRET: z.string().min(32).optional(),
  JWT_ISSUER: z.string().min(1).default("tech-commerce"),
  JWT_AUDIENCE: z.string().min(1).default("tech-commerce-api"),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(10),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
  RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(60).default(20),
  VERIFICATION_TOKEN_TTL_MINUTES: z.coerce.number().int().min(5).max(1440).default(30),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  TRUST_PROXY: booleanFromString,
  SERVE_STOREFRONT: booleanFromString,
  MEDIA_STORAGE_PROVIDER: z.enum(["unconfigured", "cloudinary", "s3"]).default("unconfigured"),
  MEDIA_MAX_UPLOAD_MB: z.coerce.number().int().min(1).max(25).default(12),
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  CLOUDINARY_FOLDER: z.string().trim().min(1).default("tech-commerce"),
  S3_ENDPOINT: optionalUrl,
  S3_REGION: z.string().trim().min(1).default("auto"),
  S3_BUCKET: z.string().trim().min(1).optional(),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  S3_PUBLIC_BASE_URL: optionalUrl,
  S3_FORCE_PATH_STYLE: booleanFromString,
  ADMIN_BOOTSTRAP_EMAIL: z.string().trim().email().max(254).transform((value) => value.toLowerCase()).optional(),
  ADMIN_BOOTSTRAP_PASSWORD: z.string().min(10).max(128)
    .regex(/[A-Za-z]/, "Admin bootstrap password must include a letter.")
    .regex(/\d/, "Admin bootstrap password must include a number.")
    .optional(),
  ADMIN_BOOTSTRAP_NAME: z.string().trim().min(2).max(120).default("Super Admin"),
}).superRefine((value, context) => {
  if (Boolean(value.ADMIN_BOOTSTRAP_EMAIL) !== Boolean(value.ADMIN_BOOTSTRAP_PASSWORD)) {
    context.addIssue({ code: "custom", path: ["ADMIN_BOOTSTRAP_EMAIL"], message: "Admin bootstrap email and password must be configured together." });
  }
  if (value.NODE_ENV === "production" && (!process.env.JWT_ACCESS_SECRET?.trim() || value.JWT_ACCESS_SECRET === "replace-with-at-least-32-random-characters")) {
    context.addIssue({ code: "custom", path: ["JWT_ACCESS_SECRET"], message: "A unique production secret is required." });
  }
  if (value.NODE_ENV === "production" && !value.PAYMENT_CONFIG_SECRET) {
    context.addIssue({ code: "custom", path: ["PAYMENT_CONFIG_SECRET"], message: "A dedicated payment credential encryption secret is required." });
  }
  if (value.NODE_ENV === "production" && !value.COURIER_CONFIG_SECRET) {
    context.addIssue({ code: "custom", path: ["COURIER_CONFIG_SECRET"], message: "A dedicated courier credential encryption secret is required." });
  }
  if (value.NODE_ENV === "production" && !process.env.MONGODB_URI?.trim()) {
    context.addIssue({ code: "custom", path: ["MONGODB_URI"], message: "An explicit production database URI is required." });
  }
  if (value.NODE_ENV === "production" && !(process.env.CORS_ORIGINS?.trim() || process.env.CLIENT_ORIGIN?.trim())) {
    context.addIssue({ code: "custom", path: ["CORS_ORIGINS"], message: "An explicit production CORS origin is required." });
  }
  if (value.NODE_ENV === "production" && value.MEDIA_STORAGE_PROVIDER === "unconfigured") {
    context.addIssue({ code: "custom", path: ["MEDIA_STORAGE_PROVIDER"], message: "A production media storage provider is required." });
  }
  if (value.MEDIA_STORAGE_PROVIDER === "cloudinary" && (!value.CLOUDINARY_CLOUD_NAME || !value.CLOUDINARY_API_KEY || !value.CLOUDINARY_API_SECRET)) {
    context.addIssue({ code: "custom", path: ["CLOUDINARY_API_SECRET"], message: "Cloudinary cloud name, API key, and API secret are required." });
  }
  if (value.MEDIA_STORAGE_PROVIDER === "s3" && (!value.S3_ENDPOINT || !value.S3_BUCKET || !value.S3_ACCESS_KEY_ID || !value.S3_SECRET_ACCESS_KEY || !value.S3_PUBLIC_BASE_URL)) {
    context.addIssue({ code: "custom", path: ["S3_BUCKET"], message: "S3 endpoint, bucket, credentials, and public base URL are required." });
  }
  for (const origin of (value.CORS_ORIGINS ?? value.CLIENT_ORIGIN).split(",")) {
    try {
      const url = new URL(origin.trim());
      if (!["http:", "https:"].includes(url.protocol) || url.origin !== origin.trim()) throw new Error("Invalid origin");
    } catch {
      context.addIssue({ code: "custom", path: ["CORS_ORIGINS"], message: "CORS origins must be comma-separated HTTP(S) origins without paths or wildcards." });
      break;
    }
  }
});

const parsedEnvironment = environmentSchema.safeParse(process.env);

if (!parsedEnvironment.success) {
  const issues = parsedEnvironment.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join(", ");
  throw new Error(`Invalid server environment: ${issues}`);
}

export const env = parsedEnvironment.data;

