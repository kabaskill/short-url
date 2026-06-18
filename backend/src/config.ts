import { z } from "zod"

const httpUrlSchema = z
  .string()
  .url()
  .refine(
    (value) => usesProtocol(value, ["http:", "https:"]),
    "Must use the http or https protocol",
  )

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z
    .string()
    .url()
    .refine(
      (value) => usesProtocol(value, ["postgres:", "postgresql:"]),
      "Must use the postgres or postgresql protocol",
    ),
  PUBLIC_BASE_URL: httpUrlSchema,
  FRONTEND_ORIGIN: httpUrlSchema,
})

export interface AppConfig {
  databaseUrl: string
  frontendOrigin: string
  nodeEnv: "development" | "test" | "production"
  port: number
  publicBaseUrl: string
}

export class ConfigurationError extends Error {
  readonly issues: string[]

  constructor(issues: string[]) {
    super(`Invalid environment configuration: ${issues.join("; ")}`)
    this.name = "ConfigurationError"
    this.issues = issues
  }
}

export function parseConfig(
  environment: NodeJS.ProcessEnv = process.env,
): AppConfig {
  const result = environmentSchema.safeParse(environment)

  if (!result.success) {
    const issues = result.error.issues.map((issue) => {
      const path = issue.path.join(".") || "environment"
      return `${path}: ${issue.message}`
    })

    throw new ConfigurationError(issues)
  }

  return {
    databaseUrl: result.data.DATABASE_URL,
    frontendOrigin: stripTrailingSlash(result.data.FRONTEND_ORIGIN),
    nodeEnv: result.data.NODE_ENV,
    port: result.data.PORT,
    publicBaseUrl: stripTrailingSlash(result.data.PUBLIC_BASE_URL),
  }
}

function stripTrailingSlash(value: string): string {
  return value.replace(/\/+$/, "")
}

function usesProtocol(value: string, protocols: string[]): boolean {
  try {
    return protocols.includes(new URL(value).protocol)
  } catch {
    return false
  }
}
