import { afterEach, describe, expect, it, vi } from "vitest"

import { ApiError, getLinks, shortenUrl } from "./api"

const validResponse = {
  created: true,
  link: {
    id: "d53104a2-72b1-444f-bd84-718e9a259584",
    code: "short123",
    originalUrl: "https://example.com/",
    shortUrl: "http://localhost:3000/r/short123",
    visitCount: 0,
    createdAt: "2026-06-18T08:00:00.000Z",
  },
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("shortenUrl", () => {
  it("submits and validates a shortened URL", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validResponse), {
        status: 201,
        headers: { "Content-Type": "application/json" },
      })
    )

    await expect(shortenUrl("https://example.com")).resolves.toEqual(
      validResponse
    )
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/shorten",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ url: "https://example.com" }),
      })
    )
  })

  it("uses a structured backend error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "INVALID_URL",
            message: "URL is not supported",
          },
        }),
        { status: 400 }
      )
    )

    await expect(shortenUrl("https://example.com")).rejects.toMatchObject({
      name: "ApiError",
      code: "INVALID_URL",
      message: "URL is not supported",
      status: 400,
    } satisfies Partial<ApiError>)
  })

  it("rejects malformed success responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ created: true }), { status: 201 })
    )

    await expect(shortenUrl("https://example.com")).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    } satisfies Partial<ApiError>)
  })

  it("turns network failures into actionable errors", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed"))

    await expect(shortenUrl("https://example.com")).rejects.toMatchObject({
      code: "NETWORK_ERROR",
    } satisfies Partial<ApiError>)
  })
})

describe("getLinks", () => {
  it("loads and validates the links list", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ links: [validResponse.link] }), {
        status: 200,
      })
    )

    await expect(getLinks()).resolves.toEqual([validResponse.link])
    expect(fetchMock).toHaveBeenCalledWith(
      "http://localhost:3000/links",
      undefined
    )
  })

  it("rejects an invalid links response", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify({ links: [{ id: "invalid" }] }), {
        status: 200,
      })
    )

    await expect(getLinks()).rejects.toMatchObject({
      code: "INVALID_RESPONSE",
    } satisfies Partial<ApiError>)
  })
})
