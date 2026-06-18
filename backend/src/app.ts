import cors from "cors"
import express, { type Express } from "express"
import type { Logger } from "pino"
import { pinoHttp } from "pino-http"

import { errorHandler, notFoundHandler } from "./errors.js"
import { logger as defaultLogger } from "./logger.js"

export interface AppOptions {
  frontendOrigin: string
  logger?: Logger
}

export function createApp({
  frontendOrigin,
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

  app.get("/health", (_request, response) => {
    response.status(200).json({ status: "ok" })
  })

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
