import { connectToDatabase, disconnectFromDatabase } from "../config/database.js";
import { seedDemoProducts } from "../seeds/demo-products.js";

async function main() {
  await connectToDatabase();
  const result = await seedDemoProducts();
  console.info(`Demo catalog ready. Created ${result.createdProducts} of ${result.totalDefinitions} product definitions.`);
  await disconnectFromDatabase();
}

main().catch(async (error: unknown) => {
  console.error("Demo catalog seed failed.", error);
  await disconnectFromDatabase();
  process.exitCode = 1;
});
