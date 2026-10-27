import multer from "multer";

import { env } from "../config/env.js";
import { AppError } from "../utils/app-error.js";

const allowedImageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

export const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: env.MEDIA_MAX_UPLOAD_MB * 1024 * 1024, fields: 8, fieldSize: 4_096 },
  fileFilter: (_request, file, callback) => {
    if (!allowedImageMimeTypes.has(file.mimetype.toLowerCase())) {
      callback(new AppError(415, "UNSUPPORTED_MEDIA_TYPE", "Only JPEG, PNG, WebP, and AVIF images can be uploaded."));
      return;
    }
    callback(null, true);
  },
});
