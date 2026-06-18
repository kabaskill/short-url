import "dotenv/config"

import { createServer, type Server } from "node:http"

import type { Sql } from "postgres"

import { createApp } from "./app.js"
import { parseConfig } from "./config.js"
import {
  checkDatabase,
  closeDatabase,
  createDatabase,
} from "./db/database.js"
import { LinkRepository } from "./db/link-repository.js"
import { runMigrations } from "./db/migrator.js"
import { LinkService } from "./links/link-service.js"
import { logger } from "./logger.js"

let database: Sql | undefined
let server: Server | undefined
let isShuttingDown = false

async function start(): Promise<void> {
  const config = parseConfig()
  const activeDatabase = createDatabase(config.databaseUrl)
  database = activeDatabase

  await runMigrations(activeDatabase)
  const linkRepository = new LinkRepository(activeDatabase)
  const linkService = new LinkService(linkRepository, config.publicBaseUrl)

  const app = createApp({
    frontendOrigin: config.frontendOrigin,
    healthCheck: () => checkDatabase(activeDatabase),
    linkService,
    logger,
  })

  server = createServer(app)
  server.on("error", (error) => {
    logger.fatal({ error }, "Backend server failed")
    void shutdown("SERVER_ERROR", 1)
  })

  server.listen(config.port, () => {
    logger.info(
      {
        environment: config.nodeEnv,
        port: config.port,
      },
      "Backend server listening",
    )
  })
}

async function shutdown(reason: string, exitCode = 0): Promise<void> {
  if (isShuttingDown) {
    return
  }

  isShuttingDown = true
  logger.info({ reason }, "Shutting down backend server")

  const forceShutdownTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out")
    process.exit(1)
  }, 10_000)
  forceShutdownTimer.unref()

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server?.close((error) => {
          if (error) {
            reject(error)
            return
          }

          resolve()
        })
      })
    }

    if (database) {
      await closeDatabase(database)
    }

    clearTimeout(forceShutdownTimer)
    logger.info("Backend server stopped")
    process.exit(exitCode)
  } catch (error) {
    clearTimeout(forceShutdownTimer)
    logger.error({ error }, "Failed to stop backend server cleanly")
    process.exit(1)
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT")
})
process.on("SIGTERM", () => {
  void shutdown("SIGTERM")
})

start().catch(async (error: unknown) => {
  logger.fatal({ error }, "Backend startup failed")

  if (database) {
    await closeDatabase(database).catch((closeError: unknown) => {
      logger.error({ error: closeError }, "Failed to close database connection")
    })
  }

  process.exit(1)
})
