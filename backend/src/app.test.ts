import pino from "pino"
import request from "supertest"
import { describe, expect, it } from "vitest"

import { createApp } from "./app.js"

const app = createApp({
  frontendOrigin: "http://localhost:5173",
  logger: pino({ level: "silent" }),
})

describe("application foundation", () => {
  it("returns the health status", async () => {
    const response = await request(app).get("/health")

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      status: "ok",
      database: "ok",
    })
    expect(response.headers["x-powered-by"]).toBeUndefined()
  })

  it("returns unavailable when the dependency check fails", async () => {
    const unavailableApp = createApp({
      frontendOrigin: "http://localhost:5173",
      healthCheck: async () => {
        throw new Error("Database unavailable")
      },
      logger: pino({ level: "silent" }),
    })

    const response = await request(unavailableApp).get("/health")

    expect(response.status).toBe(503)
    expect(response.body).toEqual({
      status: "unavailable",
      database: "unavailable",
    })
  })

  it("returns a structured response for unknown routes", async () => {
    const response = await request(app).get("/missing")

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Route not found",
      },
    })
  })

  it("returns a structured response for malformed JSON", async () => {
    const response = await request(app)
      .post("/missing")
      .set("Content-Type", "application/json")
      .send('{"url":')

    expect(response.status).toBe(400)
    expect(response.body).toEqual({
      error: {
        code: "INVALID_JSON",
        message: "Request body contains invalid JSON",
      },
    })
  })

  it("allows requests from the configured frontend origin", async () => {
    const response = await request(app)
      .get("/health")
      .set("Origin", "http://localhost:5173")

    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost:5173",
    )
  })
})
