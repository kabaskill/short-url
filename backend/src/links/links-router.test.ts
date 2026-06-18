import type {
  CreateLinkResult,
  Link,
  LinkStore,
} from "../db/link-repository.js"
import pino from "pino"
import request from "supertest"
import { describe, expect, it, vi } from "vitest"

import { createApp } from "../app.js"
import { LinkService } from "./link-service.js"

const link: Link = {
  id: "d53104a2-72b1-444f-bd84-718e9a259584",
  code: "short123",
  originalUrl: "https://example.com/",
  normalizedUrl: "https://example.com/",
  visitCount: 0,
  createdAt: new Date("2026-06-18T08:00:00.000Z"),
}

function createTestApp(overrides: Partial<LinkStore> = {}) {
  const linkStore: LinkStore = {
    createOrReuse: vi.fn(
      async (): Promise<CreateLinkResult> => ({
        created: true,
        link,
      }),
    ),
    incrementVisitsByCode: vi.fn(async () => link),
    list: vi.fn(async () => [link]),
    ...overrides,
  }
  const linkService = new LinkService(
    linkStore,
    "http://localhost:3000",
    {
      generateCode: () => link.code,
      generateId: () => link.id,
    },
  )

  return {
    app: createApp({
      frontendOrigin: "http://localhost:5173",
      linkService,
      logger: pino({ level: "silent" }),
    }),
    linkStore,
  }
}

describe("links routes", () => {
  it("creates a short link", async () => {
    const { app } = createTestApp()
    const response = await request(app)
      .post("/shorten")
      .send({ url: "https://example.com" })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      created: true,
      link: {
        id: link.id,
        code: link.code,
        originalUrl: link.originalUrl,
        shortUrl: "http://localhost:3000/r/short123",
        visitCount: 0,
        createdAt: "2026-06-18T08:00:00.000Z",
      },
    })
  })

  it("returns 200 when an existing URL is reused", async () => {
    const { app } = createTestApp({
      createOrReuse: vi.fn(async () => ({
        created: false,
        link,
      })),
    })
    const response = await request(app)
      .post("/shorten")
      .send({ url: "https://example.com" })

    expect(response.status).toBe(200)
    expect(response.body.created).toBe(false)
  })

  it.each([
    [{}, "url"],
    [{ url: "" }, "url"],
    [{ url: "example.com" }, undefined],
    [{ url: "https://example.com", unexpected: true }, "unexpected"],
  ])("rejects invalid shorten body %#", async (body, issuePath) => {
    const { app } = createTestApp()
    const response = await request(app).post("/shorten").send(body)

    expect(response.status).toBe(400)
    expect(response.body.error.code).toMatch(
      /^(VALIDATION_ERROR|INVALID_URL)$/,
    )

    if (issuePath) {
      expect(response.body.error.details.issues).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: issuePath }),
        ]),
      )
    }
  })

  it("lists links", async () => {
    const { app } = createTestApp()
    const response = await request(app).get("/links")

    expect(response.status).toBe(200)
    expect(response.body.links).toHaveLength(1)
    expect(response.body.links[0]).not.toHaveProperty("normalizedUrl")
  })

  it("redirects and records a visit", async () => {
    const { app, linkStore } = createTestApp()
    const response = await request(app).get("/r/short123")

    expect(response.status).toBe(302)
    expect(response.headers.location).toBe("https://example.com/")
    expect(linkStore.incrementVisitsByCode).toHaveBeenCalledWith("short123")
  })

  it("returns 404 for an unknown code", async () => {
    const { app } = createTestApp({
      incrementVisitsByCode: vi.fn(async () => null),
    })
    const response = await request(app).get("/r/missing")

    expect(response.status).toBe(404)
    expect(response.body).toEqual({
      error: {
        code: "LINK_NOT_FOUND",
        message: "Short link not found",
      },
    })
  })

  it("rejects invalid short codes", async () => {
    const { app } = createTestApp()
    const response = await request(app).get("/r/invalid!")

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe("VALIDATION_ERROR")
  })
})
