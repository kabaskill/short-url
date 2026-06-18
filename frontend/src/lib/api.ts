import { z } from "zod"

const publicLinkSchema = z.object({
  id: z.uuid(),
  code: z.string().min(1),
  originalUrl: z.url(),
  shortUrl: z.url(),
  visitCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
})

const shortenResponseSchema = z.object({
  created: z.boolean(),
  link: publicLinkSchema,
})

const linksResponseSchema = z.object({
  links: z.array(publicLinkSchema),
})

const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
  }),
})

export type PublicLink = z.infer<typeof publicLinkSchema>
export type ShortenResponse = z.infer<typeof shortenResponseSchema>
export type LinksResponse = z.infer<typeof linksResponseSchema>

export class ApiError extends Error {
  readonly code: string
  readonly status?: number

  constructor(message: string, code: string, status?: number) {
    super(message)
    this.name = "ApiError"
    this.code = code
    this.status = status
  }
}

const configuredApiBaseUrl =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000"
const apiBaseUrl = configuredApiBaseUrl.replace(/\/+$/, "")

export async function shortenUrl(url: string): Promise<ShortenResponse> {
  return request("/shorten", shortenResponseSchema, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ url }),
  })
}

export async function getLinks(): Promise<PublicLink[]> {
  const response = await request("/links", linksResponseSchema)
  return response.links
}

async function request<TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init?: RequestInit
): Promise<z.infer<TSchema>> {
  let response: Response

  try {
    response = await fetch(`${apiBaseUrl}${path}`, init)
  } catch {
    throw new ApiError(
      "Unable to reach the server. Check your connection and try again.",
      "NETWORK_ERROR"
    )
  }

  const payload = await parseJson(response)

  if (!response.ok) {
    const parsedError = apiErrorSchema.safeParse(payload)
    if (parsedError.success) {
      throw new ApiError(
        parsedError.data.error.message,
        parsedError.data.error.code,
        response.status
      )
    }

    throw new ApiError(
      "The server could not complete the request. Please try again.",
      "HTTP_ERROR",
      response.status
    )
  }

  const parsedResponse = schema.safeParse(payload)
  if (!parsedResponse.success) {
    throw new ApiError(
      "The server returned an unexpected response. Please try again.",
      "INVALID_RESPONSE",
      response.status
    )
  }

  return parsedResponse.data
}

async function parseJson(response: Response): Promise<unknown> {
  const body = await response.text()

  if (!body) {
    return undefined
  }

  try {
    return JSON.parse(body)
  } catch {
    return undefined
  }
}
