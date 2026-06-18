import {
  ArrowSquareOutIcon,
  ArrowClockwiseIcon,
  ChartBarIcon,
  LinkSimpleIcon,
  SpinnerGapIcon,
} from "@phosphor-icons/react"

import { Button } from "@/components/ui/button"
import type { PublicLink } from "@/lib/api"

export interface LinksOverviewProps {
  error: string | null
  isInitialLoading: boolean
  isRefreshing: boolean
  links: PublicLink[]
  onRetry: () => void
}

export function LinksOverview({
  error,
  isInitialLoading,
  isRefreshing,
  links,
  onRetry,
}: LinksOverviewProps) {
  return (
    <section aria-labelledby="links-heading" className="mt-12">
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 id="links-heading" className="text-xl font-semibold">
            Your links
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Visit counts refresh when you return to this page.
          </p>
        </div>

        {links.length > 0 ? (
          <Button
            aria-label="Refresh links"
            disabled={isRefreshing}
            onClick={onRetry}
            size="icon"
            type="button"
            variant="ghost"
          >
            {isRefreshing ? (
              <SpinnerGapIcon
                aria-hidden="true"
                className="animate-spin"
                weight="bold"
              />
            ) : (
              <ArrowClockwiseIcon aria-hidden="true" />
            )}
          </Button>
        ) : null}
      </div>

      {isInitialLoading ? <LinksLoading /> : null}

      {!isInitialLoading && error && links.length === 0 ? (
        <div
          className="rounded-2xl border border-destructive/25 bg-destructive/8 p-5"
          role="alert"
        >
          <p className="text-sm text-destructive">{error}</p>
          <Button
            className="mt-4"
            onClick={onRetry}
            size="sm"
            type="button"
            variant="outline"
          >
            <ArrowClockwiseIcon aria-hidden="true" />
            Try again
          </Button>
        </div>
      ) : null}

      {!isInitialLoading && !error && links.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-8 text-center">
          <span className="mx-auto flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <LinkSimpleIcon aria-hidden="true" className="size-5" />
          </span>
          <h3 className="mt-4 font-medium">No links yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Your shortened links will appear here.
          </p>
        </div>
      ) : null}

      {links.length > 0 ? (
        <div className="space-y-3">
          {error ? (
            <div
              className="flex flex-col gap-3 rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center sm:justify-between"
              role="alert"
            >
              <span>{error}</span>
              <Button
                onClick={onRetry}
                size="sm"
                type="button"
                variant="outline"
              >
                Retry
              </Button>
            </div>
          ) : null}

          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {links.map((link) => (
              <LinkRow key={link.id} link={link} />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

function LinkRow({ link }: { link: PublicLink }) {
  return (
    <li className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <a
          className="inline-flex max-w-full items-center gap-1.5 font-mono text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href={link.shortUrl}
          rel="noreferrer"
          target="_blank"
        >
          <span className="truncate">{link.shortUrl}</span>
          <ArrowSquareOutIcon
            aria-hidden="true"
            className="size-3.5 shrink-0"
          />
        </a>
        <p
          className="mt-1 truncate text-sm text-muted-foreground"
          title={link.originalUrl}
        >
          {link.originalUrl}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Created {formatDate(link.createdAt)}
        </p>
      </div>

      <div
        aria-label={`${link.visitCount} ${link.visitCount === 1 ? "visit" : "visits"}`}
        className="flex w-fit items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-sm tabular-nums"
      >
        <ChartBarIcon aria-hidden="true" className="size-4" />
        <span className="font-medium">{link.visitCount}</span>
        <span className="text-muted-foreground">
          {link.visitCount === 1 ? "visit" : "visits"}
        </span>
      </div>
    </li>
  )
}

function LinksLoading() {
  return (
    <div aria-label="Loading links" className="space-y-3" role="status">
      {[0, 1, 2].map((item) => (
        <div
          className="h-24 animate-pulse rounded-2xl border bg-muted/50"
          key={item}
        />
      ))}
      <span className="sr-only">Loading links</span>
    </div>
  )
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}
