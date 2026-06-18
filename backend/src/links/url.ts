import { ApiError } from "../errors.js"

export interface NormalizedUrl {
  originalUrl: string
  normalizedUrl: string
}

export function normalizeUrl(value: string): NormalizedUrl {
  const trimmedValue = value.trim()
  let url: URL

  try {
    url = new URL(trimmedValue)
  } catch {
    throw invalidUrlError()
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw invalidUrlError()
  }

  if (url.username || url.password) {
    throw new ApiError(
      400,
      "INVALID_URL",
      "URL credentials are not supported",
    )
  }

  return {
    originalUrl: url.href,
    normalizedUrl: url.href,
  }
}

function invalidUrlError(): ApiError {
  return new ApiError(
    400,
    "INVALID_URL",
    "URL must be an absolute HTTP or HTTPS URL",
  )
}
