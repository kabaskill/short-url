import { Router } from "express"
import { z } from "zod"

import { ApiError } from "../errors.js"
import type { LinkService } from "./link-service.js"

const shortenBodySchema = z
  .object({
    url: z.string().trim().min(1, "URL is required"),
  })
  .strict()

const codeParamsSchema = z.object({
  code: z
    .string()
    .min(1)
    .max(16)
    .regex(/^[A-Za-z0-9_-]+$/, "Invalid short code"),
})

export function createLinksRouter(linkService: LinkService): Router {
  const router = Router()

  router.post("/shorten", async (request, response) => {
    const body = parseRequest(shortenBodySchema, request.body)
    const result = await linkService.shorten(body.url)

    response.status(result.created ? 201 : 200).json(result)
  })

  router.get("/links", async (_request, response) => {
    const links = await linkService.list()
    response.status(200).json({ links })
  })

  router.get("/r/:code", async (request, response) => {
    const params = parseRequest(codeParamsSchema, request.params)
    const originalUrl = await linkService.resolve(params.code)

    response.redirect(302, originalUrl)
  })

  return router
}

function parseRequest<TSchema extends z.ZodTypeAny>(
  schema: TSchema,
  value: unknown,
): z.infer<TSchema> {
  const result = schema.safeParse(value)

  if (!result.success) {
    throw new ApiError(400, "VALIDATION_ERROR", "Request validation failed", {
      issues: result.error.issues.map((issue) => ({
        path:
          issue.path.join(".") ||
          (issue.code === "unrecognized_keys" ? issue.keys.join(".") : ""),
        message: issue.message,
      })),
    })
  }

  return result.data
}
