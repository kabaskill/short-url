import {
  CheckIcon,
  CopyIcon,
  LinkSimpleIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react"
import { type SubmitEvent, useState } from "react"
import { z } from "zod"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ApiError, shortenUrl, type ShortenResponse } from "@/lib/api"

const urlSchema = z
  .url("Enter a complete URL, including http:// or https://")
  .refine((value) => {
    try {
      const protocol = new URL(value).protocol
      return protocol === "http:" || protocol === "https:"
    } catch {
      return false
    }
  }, "Only HTTP and HTTPS URLs are supported")

export interface ShortenFormProps {
  onShortened?: (result: ShortenResponse) => void
}

export function ShortenForm({ onShortened }: ShortenFormProps) {
  const [url, setUrl] = useState("")
  const [result, setResult] = useState<ShortenResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle"
  )

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const validation = urlSchema.safeParse(url.trim())
    if (!validation.success) {
      setError(validation.error.issues[0]?.message ?? "Enter a valid URL")
      setResult(null)
      return
    }

    setIsSubmitting(true)
    setError(null)
    setResult(null)
    setCopyState("idle")

    try {
      const shortened = await shortenUrl(validation.data)
      setResult(shortened)
      onShortened?.(shortened)
    } catch (requestError) {
      setResult(null)
      setError(getErrorMessage(requestError))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCopy() {
    if (!result) {
      return
    }

    try {
      await navigator.clipboard.writeText(result.link.shortUrl)
      setCopyState("copied")
    } catch {
      setCopyState("failed")
    }
  }

  return (
    <section aria-labelledby="shorten-heading" className="p-4 sm:p-8">
      <h2 className="sr-only" id="shorten-heading">
        Create a short link
      </h2>
      <form noValidate onSubmit={handleSubmit}>
        <label className="text-base font-medium" htmlFor="destination-url">
          Destination URL
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <LinkSimpleIcon
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              aria-describedby={error ? "shorten-error" : undefined}
              aria-invalid={error ? true : undefined}
              autoComplete="url"
              className="h-11 pl-10"
              disabled={isSubmitting}
              id="destination-url"
              name="url"
              onChange={(event) => {
                setUrl(event.target.value)
                if (error) {
                  setError(null)
                }
              }}
              placeholder="https://example.com/a/very/long/path"
              type="url"
              value={url}
            />
          </div>
          <Button
            className="h-11 w-full sm:w-auto"
            disabled={isSubmitting}
            size="lg"
            type="submit"
          >
            {isSubmitting ? (
              <>
                <SpinnerGapIcon
                  aria-hidden="true"
                  className="animate-spin"
                  weight="bold"
                />
                Shortening
              </>
            ) : (
              "Shorten URL"
            )}
          </Button>
        </div>
      </form>

      <div aria-live="polite">
        {error ? (
          <div
            className="mt-5 rounded-2xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive"
            id="shorten-error"
            role="alert"
          >
            {error}
          </div>
        ) : null}

        {result ? (
          <div className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-4">
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <CheckIcon
                  aria-hidden="true"
                  className="size-3"
                  weight="bold"
                />
              </span>
              {result.created
                ? "Your short link is ready"
                : "This URL was already shortened"}
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <a
                className="min-w-0 flex-1 truncate rounded-xl bg-background px-3 py-2.5 font-mono text-sm text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href={result.link.shortUrl}
                rel="noreferrer"
                target="_blank"
              >
                {result.link.shortUrl}
              </a>
              <Button
                aria-label="Copy short link"
                onClick={handleCopy}
                type="button"
                variant="outline"
              >
                {copyState === "copied" ? (
                  <CheckIcon aria-hidden="true" weight="bold" />
                ) : (
                  <CopyIcon aria-hidden="true" />
                )}
                {copyState === "copied" ? "Copied" : "Copy"}
              </Button>
            </div>

            {copyState === "failed" ? (
              <p className="mt-2 text-sm text-destructive" role="alert">
                Copy failed. Select the short link and copy it manually.
              </p>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  )
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }

  return "Something went wrong. Please try again."
}
