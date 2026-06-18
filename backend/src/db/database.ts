import postgres, { type Sql } from "postgres"

export function createDatabase(databaseUrl: string): Sql {
  return postgres(databaseUrl, {
    connect_timeout: 10,
    idle_timeout: 20,
    max: 10,
  })
}

export async function checkDatabase(database: Sql): Promise<void> {
  await database`SELECT 1`
}

export async function closeDatabase(database: Sql): Promise<void> {
  await database.end({ timeout: 5 })
}
