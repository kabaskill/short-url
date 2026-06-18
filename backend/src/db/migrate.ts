import "dotenv/config"

import { parseConfig } from "../config.js"
import { logger } from "../logger.js"
import { closeDatabase, createDatabase } from "./database.js"
import { runMigrations } from "./migrator.js"

const config = parseConfig()
const database = createDatabase(config.databaseUrl)

try {
  await runMigrations(database)
  logger.info("Database migrations completed")
} catch (error) {
  logger.fatal({ error }, "Database migration failed")
  process.exitCode = 1
} finally {
  await closeDatabase(database)
}
