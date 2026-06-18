import cors from "cors"
import express, { type Express } from "express"
import type { Logger } from "pino"
import { pinoHttp } from "pino-http"

import { errorHandler, notFoundHandler } from "./errors.js"
import { logger as defaultLogger } from "./logger.js"

export interface AppOptions {
  frontendOrigin: string
  healthCheck?: () => Promise<void>
  logger?: Logger
}

export function createApp({
  frontendOrigin,
  healthCheck = async () => undefined,
  logger = defaultLogger,
}: AppOptions): Express {
  const app = express()

  app.disable("x-powered-by")
  app.use(pinoHttp({ logger }))
  app.use(
    cors({
      origin: frontendOrigin,
    }),
  )
  app.use(express.json({ limit: "16kb" }))

  app.get("/health", async (request, response) => {
    try {
      await healthCheck()
      response.status(200).json({
        status: "ok",
        database: "ok",
      })
    } catch (error) {
      request.log.warn({ error }, "Health check failed")
      response.status(503).json({
        status: "unavailable",
        database: "unavailable",
      })
    }
  })

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
