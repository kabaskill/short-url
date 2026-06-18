import type { ErrorRequestHandler, RequestHandler } from "express"

interface ErrorResponse {
  error: {
    code: string
    details?: unknown
    message: string
  }
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = "ApiError"
  }
}

export const notFoundHandler: RequestHandler = (_request, response) => {
  response.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  } satisfies ErrorResponse)
}

export const errorHandler: ErrorRequestHandler = (
  error: unknown,
  request,
  response,
  _next,
) => {
  void _next

  if (isMalformedJsonError(error)) {
    response.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Request body contains invalid JSON",
      },
    } satisfies ErrorResponse)
    return
  }

  if (error instanceof ApiError) {
    if (error.status >= 500) {
      request.log.error({ error }, "API request failed")
    }

    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    } satisfies ErrorResponse)
    return
  }

  request.log.error({ error }, "Unhandled request error")
  response.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected error occurred",
    },
  } satisfies ErrorResponse)
}

function isMalformedJsonError(error: unknown): error is SyntaxError {
  if (!(error instanceof SyntaxError)) {
    return false
  }

  return (
    "status" in error &&
    error.status === 400 &&
    "type" in error &&
    error.type === "entity.parse.failed"
  )
}
