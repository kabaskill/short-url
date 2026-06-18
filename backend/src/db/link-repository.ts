import type { Sql } from "postgres"
import { z } from "zod"

const linkRowSchema = z.object({
  id: z.string().uuid(),
  code: z.string().min(1),
  originalUrl: z.string().url(),
  normalizedUrl: z.string().url(),
  visitCount: z.coerce.number().int().nonnegative().safe(),
  createdAt: z.coerce.date(),
})

const createdLinkRowSchema = linkRowSchema.extend({
  created: z.boolean(),
})

export interface Link {
  id: string
  code: string
  originalUrl: string
  normalizedUrl: string
  visitCount: number
  createdAt: Date
}

export interface CreateLinkInput {
  id: string
  code: string
  originalUrl: string
  normalizedUrl: string
}

export interface CreateLinkResult {
  created: boolean
  link: Link
}

export interface LinkStore {
  createOrReuse(input: CreateLinkInput): Promise<CreateLinkResult>
  incrementVisitsByCode(code: string): Promise<Link | null>
  list(): Promise<Link[]>
}

export class LinkCodeConflictError extends Error {
  readonly code: string

  constructor(code: string) {
    super(`Short code "${code}" is already in use`)
    this.name = "LinkCodeConflictError"
    this.code = code
  }
}

export class LinkRepository implements LinkStore {
  constructor(private readonly database: Sql) {}

  async createOrReuse(input: CreateLinkInput): Promise<CreateLinkResult> {
    try {
      const rows = await this.database`
        INSERT INTO links (id, code, original_url, normalized_url)
        VALUES (
          ${input.id},
          ${input.code},
          ${input.originalUrl},
          ${input.normalizedUrl}
        )
        ON CONFLICT (normalized_url)
        DO UPDATE SET normalized_url = EXCLUDED.normalized_url
        RETURNING
          id,
          code,
          original_url AS "originalUrl",
          normalized_url AS "normalizedUrl",
          visit_count::text AS "visitCount",
          created_at AS "createdAt",
          (xmax = 0) AS created
      `
      const row = createdLinkRowSchema.parse(rows[0])
      const { created, ...link } = row

      return {
        created,
        link,
      }
    } catch (error) {
      if (isCodeConflict(error)) {
        throw new LinkCodeConflictError(input.code)
      }

      throw error
    }
  }

  async list(): Promise<Link[]> {
    const rows = await this.database`
      SELECT
        id,
        code,
        original_url AS "originalUrl",
        normalized_url AS "normalizedUrl",
        visit_count::text AS "visitCount",
        created_at AS "createdAt"
      FROM links
      ORDER BY created_at DESC, id DESC
    `

    return z.array(linkRowSchema).parse(rows)
  }

  async incrementVisitsByCode(code: string): Promise<Link | null> {
    const rows = await this.database`
      UPDATE links
      SET visit_count = visit_count + 1
      WHERE links.code = ${code}
      RETURNING
        id,
        code,
        original_url AS "originalUrl",
        normalized_url AS "normalizedUrl",
        visit_count::text AS "visitCount",
        created_at AS "createdAt"
    `

    if (!rows[0]) {
      return null
    }

    return linkRowSchema.parse(rows[0])
  }
}

function isCodeConflict(error: unknown): boolean {
  if (!isPostgresError(error)) {
    return false
  }

  return error.code === "23505" && error.constraint_name === "links_code_unique"
}

function isPostgresError(
  error: unknown,
): error is { code: string; constraint_name?: string } {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string"
  )
}
