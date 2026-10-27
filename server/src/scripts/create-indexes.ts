import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import * as models from "../models/index.js";
import { logger } from "../utils/logger.js";

async function createIndexes() {
  await connectToDatabase();
  try {
    for (const [name, model] of Object.entries(models)) {
      await model.createIndexes();
      logger.info({ model: name }, "Model indexes ensured");
    }
  } finally {
    await disconnectFromDatabase();
  }
}

createIndexes().catch((error: unknown) => {
  logger.error({ error }, "Index creation failed");
  process.exitCode = 1;
});
