import "dotenv/config"

import { createServer } from "node:http"

import { createApp } from "./app.js"
import { parseConfig } from "./config.js"
import { logger } from "./logger.js"

const config = parseConfig()
const app = createApp({
  frontendOrigin: config.frontendOrigin,
  logger,
})
const server = createServer(app)

server.listen(config.port, () => {
  logger.info(
    {
      environment: config.nodeEnv,
      port: config.port,
    },
    "Backend server listening",
  )
})

server.on("error", (error) => {
  logger.fatal({ error }, "Backend server failed")
  process.exitCode = 1
})

let isShuttingDown = false

function shutdown(signal: NodeJS.Signals): void {
  if (isShuttingDown) {
    return
  }

  isShuttingDown = true
  logger.info({ signal }, "Shutting down backend server")

  const forceShutdownTimer = setTimeout(() => {
    logger.error("Graceful shutdown timed out")
    process.exit(1)
  }, 10_000)
  forceShutdownTimer.unref()

  server.close((error) => {
    clearTimeout(forceShutdownTimer)

    if (error) {
      logger.error({ error }, "Failed to close backend server")
      process.exit(1)
    }

    logger.info("Backend server stopped")
    process.exit(0)
  })
}

process.on("SIGINT", shutdown)
process.on("SIGTERM", shutdown)
