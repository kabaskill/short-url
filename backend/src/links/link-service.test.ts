import type {
  CreateLinkResult,
  Link,
  LinkStore,
} from "../db/link-repository.js"
import { LinkCodeConflictError } from "../db/link-repository.js"
import type { ApiError } from "../errors.js"
import { describe, expect, it, vi } from "vitest"

import { LinkService } from "./link-service.js"

const storedLink: Link = {
  id: "d53104a2-72b1-444f-bd84-718e9a259584",
  code: "short123",
  originalUrl: "https://example.com/",
  normalizedUrl: "https://example.com/",
  visitCount: 2,
  createdAt: new Date("2026-06-18T08:00:00.000Z"),
}

function createStore(
  overrides: Partial<LinkStore> = {},
): LinkStore {
  return {
    createOrReuse: vi.fn(async (): Promise<CreateLinkResult> => ({
      created: true,
      link: storedLink,
    })),
    incrementVisitsByCode: vi.fn(async () => storedLink),
    list: vi.fn(async () => [storedLink]),
    ...overrides,
  }
}

describe("LinkService", () => {
  it("creates a public short link", async () => {
    const createOrReuse = vi.fn(
      async (): Promise<CreateLinkResult> => ({
        created: true,
        link: storedLink,
      }),
    )
    const service = new LinkService(
      createStore({ createOrReuse }),
      "http://localhost:3000",
      {
        generateCode: () => "short123",
        generateId: () => storedLink.id,
      },
    )

    const result = await service.shorten("HTTPS://EXAMPLE.COM:443")

    expect(createOrReuse).toHaveBeenCalledWith({
      id: storedLink.id,
      code: "short123",
      originalUrl: "https://example.com/",
      normalizedUrl: "https://example.com/",
    })
    expect(result).toEqual({
      created: true,
      link: {
        id: storedLink.id,
        code: "short123",
        originalUrl: "https://example.com/",
        shortUrl: "http://localhost:3000/r/short123",
        visitCount: 2,
        createdAt: "2026-06-18T08:00:00.000Z",
      },
    })
  })

  it("retries code collisions", async () => {
    const createOrReuse = vi
      .fn<LinkStore["createOrReuse"]>()
      .mockRejectedValueOnce(new LinkCodeConflictError("collision"))
      .mockResolvedValueOnce({
        created: true,
        link: storedLink,
      })
    const generateCode = vi
      .fn<() => string>()
      .mockReturnValueOnce("collision")
      .mockReturnValueOnce("short123")
    const service = new LinkService(
      createStore({ createOrReuse }),
      "http://localhost:3000",
      { generateCode },
    )

    await service.shorten("https://example.com")

    expect(generateCode).toHaveBeenCalledTimes(2)
    expect(createOrReuse).toHaveBeenCalledTimes(2)
  })

  it("fails cleanly when all code attempts collide", async () => {
    const service = new LinkService(
      createStore({
        createOrReuse: vi.fn(async () => {
          throw new LinkCodeConflictError("collision")
        }),
      }),
      "http://localhost:3000",
      {
        generateCode: () => "collision",
        maxCodeAttempts: 2,
      },
    )

    await expect(service.shorten("https://example.com")).rejects.toMatchObject({
      status: 503,
      code: "SHORT_CODE_GENERATION_FAILED",
    } satisfies Partial<ApiError>)
  })

  it("lists public links without internal fields", async () => {
    const service = new LinkService(
      createStore(),
      "http://localhost:3000",
    )

    const links = await service.list()

    expect(links).toEqual([
      {
        id: storedLink.id,
        code: "short123",
        originalUrl: "https://example.com/",
        shortUrl: "http://localhost:3000/r/short123",
        visitCount: 2,
        createdAt: "2026-06-18T08:00:00.000Z",
      },
    ])
  })

  it("resolves known codes and rejects unknown codes", async () => {
    const incrementVisitsByCode = vi
      .fn<LinkStore["incrementVisitsByCode"]>()
      .mockResolvedValueOnce(storedLink)
      .mockResolvedValueOnce(null)
    const service = new LinkService(
      createStore({ incrementVisitsByCode }),
      "http://localhost:3000",
    )

    await expect(service.resolve("short123")).resolves.toBe(
      "https://example.com/",
    )
    await expect(service.resolve("missing")).rejects.toMatchObject({
      status: 404,
      code: "LINK_NOT_FOUND",
    } satisfies Partial<ApiError>)
  })
})
