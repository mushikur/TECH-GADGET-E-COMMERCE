import pino from "pino";

import { env } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: "commerce-api",
    environment: env.NODE_ENV,
  },
  redact: {
    paths: ["req.headers.authorization", "password", "token", "*.password", "*.token"],
    censor: "[REDACTED]",
  },
});

