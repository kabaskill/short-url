import { randomUUID } from "node:crypto"

import { nanoid } from "nanoid"

import {
  LinkCodeConflictError,
  type Link,
  type LinkStore,
} from "../db/link-repository.js"
import { ApiError } from "../errors.js"
import { normalizeUrl } from "./url.js"

const defaultCodeLength = 8
const defaultMaxCodeAttempts = 5

export interface PublicLink {
  id: string
  code: string
  originalUrl: string
  shortUrl: string
  visitCount: number
  createdAt: string
}

export interface ShortenResult {
  created: boolean
  link: PublicLink
}

export interface LinkServiceOptions {
  generateCode?: () => string
  generateId?: () => string
  maxCodeAttempts?: number
}

export class LinkService {
  private readonly generateCode: () => string
  private readonly generateId: () => string
  private readonly maxCodeAttempts: number

  constructor(
    private readonly linkStore: LinkStore,
    private readonly publicBaseUrl: string,
    options: LinkServiceOptions = {},
  ) {
    this.generateCode =
      options.generateCode ?? (() => nanoid(defaultCodeLength))
    this.generateId = options.generateId ?? randomUUID
    this.maxCodeAttempts =
      options.maxCodeAttempts ?? defaultMaxCodeAttempts
  }

  async shorten(url: string): Promise<ShortenResult> {
    const normalizedUrl = normalizeUrl(url)

    for (let attempt = 0; attempt < this.maxCodeAttempts; attempt += 1) {
      const code = this.generateCode()

      try {
        const result = await this.linkStore.createOrReuse({
          id: this.generateId(),
          code,
          ...normalizedUrl,
        })

        return {
          created: result.created,
          link: this.toPublicLink(result.link),
        }
      } catch (error) {
        if (error instanceof LinkCodeConflictError) {
          continue
        }

        throw error
      }
    }

    throw new ApiError(
      503,
      "SHORT_CODE_GENERATION_FAILED",
      "Unable to generate a short link. Please try again.",
    )
  }

  async list(): Promise<PublicLink[]> {
    const links = await this.linkStore.list()
    return links.map((link) => this.toPublicLink(link))
  }

  async resolve(code: string): Promise<string> {
    const link = await this.linkStore.incrementVisitsByCode(code)

    if (!link) {
      throw new ApiError(404, "LINK_NOT_FOUND", "Short link not found")
    }

    return link.originalUrl
  }

  private toPublicLink(link: Link): PublicLink {
    return {
      id: link.id,
      code: link.code,
      originalUrl: link.originalUrl,
      shortUrl: `${this.publicBaseUrl}/r/${link.code}`,
      visitCount: link.visitCount,
      createdAt: link.createdAt.toISOString(),
    }
  }
}
