import { describe, expect, it } from "vitest"

import { ApiError } from "../errors.js"
import { normalizeUrl } from "./url.js"

describe("normalizeUrl", () => {
  it("normalizes an absolute URL", () => {
    expect(normalizeUrl(" HTTPS://EXAMPLE.COM:443/path?q=one#section ")).toEqual({
      originalUrl: "https://example.com/path?q=one#section",
      normalizedUrl: "https://example.com/path?q=one#section",
    })
  })

  it.each([
    "example.com",
    "ftp://example.com/file",
    "javascript:alert(1)",
    "",
  ])("rejects unsupported URL %s", (url) => {
    expect(() => normalizeUrl(url)).toThrow(ApiError)
  })

  it("rejects URLs containing credentials", () => {
    expect(() => normalizeUrl("https://user:password@example.com")).toThrow(
      "URL credentials are not supported",
    )
  })
})
