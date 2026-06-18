import { describe, expect, it } from "vitest"

import { ConfigurationError, parseConfig } from "./config.js"

describe("parseConfig", () => {
  it("parses and normalizes a valid environment", () => {
    const config = parseConfig({
      NODE_ENV: "test",
      PORT: "3100",
      DATABASE_URL: "postgres://user:password@localhost:5432/short_url",
      PUBLIC_BASE_URL: "http://localhost:3100/",
      FRONTEND_ORIGIN: "http://localhost:5173/",
    })

    expect(config).toEqual({
      databaseUrl: "postgres://user:password@localhost:5432/short_url",
      frontendOrigin: "http://localhost:5173",
      nodeEnv: "test",
      port: 3100,
      publicBaseUrl: "http://localhost:3100",
    })
  })

  it("uses defaults for the environment and port", () => {
    const config = parseConfig({
      DATABASE_URL: "postgres://user:password@localhost:5432/short_url",
      PUBLIC_BASE_URL: "http://localhost:3000",
      FRONTEND_ORIGIN: "http://localhost:5173",
    })

    expect(config.nodeEnv).toBe("development")
    expect(config.port).toBe(3000)
  })

  it("reports all invalid values", () => {
    expect(() =>
      parseConfig({
        PORT: "70000",
        DATABASE_URL: "https://localhost/database",
        PUBLIC_BASE_URL: "ftp://localhost",
        FRONTEND_ORIGIN: "not-a-url",
      }),
    ).toThrow(ConfigurationError)

    try {
      parseConfig({
        PORT: "70000",
        DATABASE_URL: "https://localhost/database",
        PUBLIC_BASE_URL: "ftp://localhost",
        FRONTEND_ORIGIN: "not-a-url",
      })
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigurationError)
      expect((error as ConfigurationError).issues).toEqual(
        expect.arrayContaining([
          expect.stringContaining("PORT"),
          expect.stringContaining("DATABASE_URL"),
          expect.stringContaining("PUBLIC_BASE_URL"),
          expect.stringContaining("FRONTEND_ORIGIN"),
        ]),
      )
    }
  })
})
