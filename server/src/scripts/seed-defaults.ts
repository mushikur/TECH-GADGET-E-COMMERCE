import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { seedDefaultStorefront } from "../seeds/default-storefront.js";
import { logger } from "../utils/logger.js";

async function main() {
  const force = process.argv.includes("--force");
  await connectToDatabase();
  const result = await seedDefaultStorefront({ force });
  logger.info(result, result.seeded ? "Default storefront settings and homepage seeded" : "Storefront settings already exist; pass --force to reset");
  await disconnectFromDatabase();
}

main().catch((error: unknown) => {
  logger.fatal({ error }, "Failed to seed default storefront");
  process.exit(1);
});
