import { createServer } from "node:http";

import { createApp } from "./app.js";
import { connectToDatabase, disconnectFromDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import { seedDefaultStorefront } from "./seeds/default-storefront.js";
import { logger } from "./utils/logger.js";

async function startServer() {
  await connectToDatabase();
  const seedResult = await seedDefaultStorefront();
  if (seedResult.seeded) {
    logger.info(seedResult, "Seeded default storefront settings and homepage");
  }

  const app = createApp();
  const server = createServer(app);

  server.listen(env.PORT, () => {
    logger.info({ port: env.PORT }, "API server listening");
  });

  const shutdown = (signal: string) => {
    logger.info({ signal }, "Graceful shutdown started");

    server.close(() => {
      void disconnectFromDatabase()
        .then(() => process.exit(0))
        .catch((error: unknown) => {
          logger.error({ error }, "Database shutdown failed");
          process.exit(1);
        });
    });

    setTimeout(() => {
      logger.error("Graceful shutdown timed out");
      process.exit(1);
    }, 10_000).unref();
  };

  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
}

startServer().catch((error: unknown) => {
  logger.fatal({ error }, "Server startup failed");
  process.exit(1);
});

