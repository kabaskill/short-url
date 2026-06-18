import { randomUUID } from "node:crypto"

import type { Sql } from "postgres"
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest"

import { closeDatabase, createDatabase } from "./database.js"
import {
  LinkCodeConflictError,
  LinkRepository,
} from "./link-repository.js"
import { runMigrations } from "./migrator.js"

const databaseUrl = process.env.TEST_DATABASE_URL
const requiresDatabase = process.env.REQUIRE_DATABASE_TESTS === "true"

if (requiresDatabase && !databaseUrl) {
  throw new Error("TEST_DATABASE_URL is required for database integration tests")
}

describe.skipIf(!databaseUrl)("LinkRepository", () => {
  let database: Sql
  let repository: LinkRepository

  beforeAll(async () => {
    database = createDatabase(databaseUrl as string)
    await database`DROP TABLE IF EXISTS links, schema_migrations`
    await runMigrations(database)
    await runMigrations(database)
    repository = new LinkRepository(database)
  })

  beforeEach(async () => {
    await database`TRUNCATE TABLE links`
  })

  afterAll(async () => {
    await closeDatabase(database)
  })

  it("applies migrations idempotently", async () => {
    const rows = await database<{ count: number }[]>`
      SELECT count(*)::int AS count
      FROM schema_migrations
    `

    expect(rows[0]?.count).toBe(1)
  })

  it("creates a link and reuses it by normalized URL", async () => {
    const first = await repository.createOrReuse({
      id: randomUUID(),
      code: "firstCode",
      originalUrl: "https://example.com/",
      normalizedUrl: "https://example.com/",
    })
    const duplicate = await repository.createOrReuse({
      id: randomUUID(),
      code: "otherCode",
      originalUrl: "https://example.com/",
      normalizedUrl: "https://example.com/",
    })

    expect(first.created).toBe(true)
    expect(duplicate.created).toBe(false)
    expect(duplicate.link).toEqual(first.link)
  })

  it("prevents duplicate rows during concurrent creation", async () => {
    const attempts = await Promise.all(
      Array.from({ length: 8 }, (_, index) =>
        repository.createOrReuse({
          id: randomUUID(),
          code: `code_${index}`,
          originalUrl: "https://example.com/concurrent",
          normalizedUrl: "https://example.com/concurrent",
        }),
      ),
    )
    const links = await repository.list()

    expect(attempts.filter((attempt) => attempt.created)).toHaveLength(1)
    expect(new Set(attempts.map((attempt) => attempt.link.id))).toHaveLength(1)
    expect(links).toHaveLength(1)
  })

  it("reports a code collision for a different URL", async () => {
    await repository.createOrReuse({
      id: randomUUID(),
      code: "sameCode",
      originalUrl: "https://example.com/one",
      normalizedUrl: "https://example.com/one",
    })

    await expect(
      repository.createOrReuse({
        id: randomUUID(),
        code: "sameCode",
        originalUrl: "https://example.com/two",
        normalizedUrl: "https://example.com/two",
      }),
    ).rejects.toBeInstanceOf(LinkCodeConflictError)
  })

  it("lists newest links first", async () => {
    const older = await repository.createOrReuse({
      id: randomUUID(),
      code: "olderCode",
      originalUrl: "https://example.com/older",
      normalizedUrl: "https://example.com/older",
    })
    await database`
      UPDATE links
      SET created_at = created_at - interval '1 minute'
      WHERE id = ${older.link.id}
    `
    const newer = await repository.createOrReuse({
      id: randomUUID(),
      code: "newerCode",
      originalUrl: "https://example.com/newer",
      normalizedUrl: "https://example.com/newer",
    })

    const links = await repository.list()

    expect(links.map((link) => link.id)).toEqual([
      newer.link.id,
      older.link.id,
    ])
  })

  it("increments visits atomically and returns null for unknown codes", async () => {
    await repository.createOrReuse({
      id: randomUUID(),
      code: "visitCode",
      originalUrl: "https://example.com/visits",
      normalizedUrl: "https://example.com/visits",
    })

    const increments = await Promise.all(
      Array.from({ length: 10 }, () =>
        repository.incrementVisitsByCode("visitCode"),
      ),
    )
    const missing = await repository.incrementVisitsByCode("missing")

    expect(increments.map((link) => link?.visitCount).sort((a, b) => {
      return (a ?? 0) - (b ?? 0)
    })).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(missing).toBeNull()
  })
})
