import type { Sql } from "postgres"
import pino from "pino"
import request from "supertest"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { createApp } from "./app.js"
import { closeDatabase, createDatabase } from "./db/database.js"
import { LinkRepository } from "./db/link-repository.js"
import { runMigrations } from "./db/migrator.js"
import { LinkService } from "./links/link-service.js"

const databaseUrl = process.env.TEST_DATABASE_URL
const requiresDatabase = process.env.REQUIRE_DATABASE_TESTS === "true"

if (requiresDatabase && !databaseUrl) {
  throw new Error("TEST_DATABASE_URL is required for database integration tests")
}

describe.skipIf(!databaseUrl)("links API", () => {
  let database: Sql
  let app: ReturnType<typeof createApp>

  beforeAll(async () => {
    database = createDatabase(databaseUrl as string)
    await database`DROP TABLE IF EXISTS links, schema_migrations`
    await runMigrations(database)

    const repository = new LinkRepository(database)
    let codeIndex = 0
    const linkService = new LinkService(
      repository,
      "http://localhost:3000",
      {
        generateCode: () => `code_${codeIndex++}`,
      },
    )

    app = createApp({
      frontendOrigin: "http://localhost:5173",
      healthCheck: async () => {
        await database`SELECT 1`
      },
      linkService,
      logger: pino({ level: "silent" }),
    })
  })

  beforeEach(async () => {
    await database`TRUNCATE TABLE links`
  })

  afterAll(async () => {
    await closeDatabase(database)
  })

  it("creates, reuses, lists, and redirects a link", async () => {
    const created = await request(app)
      .post("/shorten")
      .send({ url: "HTTPS://EXAMPLE.COM:443" })
    const reused = await request(app)
      .post("/shorten")
      .send({ url: "https://example.com/" })
    const beforeRedirect = await request(app).get("/links")
    const redirect = await request(app).get(`/r/${created.body.link.code}`)
    const afterRedirect = await request(app).get("/links")

    expect(created.status).toBe(201)
    expect(reused.status).toBe(200)
    expect(reused.body.link.id).toBe(created.body.link.id)
    expect(beforeRedirect.body.links[0].visitCount).toBe(0)
    expect(redirect.status).toBe(302)
    expect(redirect.headers.location).toBe("https://example.com/")
    expect(afterRedirect.body.links[0].visitCount).toBe(1)
  })
})
