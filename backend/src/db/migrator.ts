import { createHash } from "node:crypto"
import { readdir, readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

import type { Sql } from "postgres"

const migrationsDirectory = fileURLToPath(
  new URL("../../migrations", import.meta.url),
)
const migrationLockId = 1_946_731_809
const migrationFilePattern = /^\d{3}_[a-z0-9_]+\.sql$/

interface AppliedMigrationRow {
  checksum: string
  name: string
}

interface Migration {
  checksum: string
  name: string
  sql: string
}

export class MigrationChecksumError extends Error {
  constructor(name: string) {
    super(`Applied migration "${name}" has a different checksum`)
    this.name = "MigrationChecksumError"
  }
}

export async function runMigrations(database: Sql): Promise<void> {
  const migrations = await loadMigrations()

  await database.begin(async (transaction) => {
    await transaction`SELECT pg_advisory_xact_lock(${migrationLockId})`
    await transaction`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name text PRIMARY KEY,
        checksum text NOT NULL,
        applied_at timestamptz NOT NULL DEFAULT now()
      )
    `

    const appliedRows = await transaction<AppliedMigrationRow[]>`
      SELECT name, checksum
      FROM schema_migrations
      ORDER BY name
    `
    const appliedMigrations = new Map(
      appliedRows.map((migration) => [migration.name, migration.checksum]),
    )

    for (const migration of migrations) {
      const appliedChecksum = appliedMigrations.get(migration.name)

      if (appliedChecksum && appliedChecksum !== migration.checksum) {
        throw new MigrationChecksumError(migration.name)
      }

      if (appliedChecksum) {
        continue
      }

      await transaction.unsafe(migration.sql)
      await transaction`
        INSERT INTO schema_migrations (name, checksum)
        VALUES (${migration.name}, ${migration.checksum})
      `
    }
  })
}

async function loadMigrations(): Promise<Migration[]> {
  const fileNames = (await readdir(migrationsDirectory))
    .filter((fileName) => migrationFilePattern.test(fileName))
    .sort()

  return Promise.all(
    fileNames.map(async (name) => {
      const sql = await readFile(`${migrationsDirectory}/${name}`, "utf8")

      return {
        checksum: createHash("sha256").update(sql).digest("hex"),
        name,
        sql,
      }
    }),
  )
}
