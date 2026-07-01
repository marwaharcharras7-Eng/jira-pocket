import "dotenv/config";
import app from "./app";
import { logger } from "./lib/logger";

console.log("🔥 DATABASE_URL =", process.env.DATABASE_URL);

const port = Number(process.env["PORT"]) || 8080;

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
});
