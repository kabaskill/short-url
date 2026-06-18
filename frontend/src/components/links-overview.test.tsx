import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type { PublicLink } from "@/lib/api"

import { LinksOverview } from "./links-overview"

const link: PublicLink = {
  id: "d53104a2-72b1-444f-bd84-718e9a259584",
  code: "short123",
  originalUrl: "https://example.com/a/long/path",
  shortUrl: "http://localhost:3000/r/short123",
  visitCount: 3,
  createdAt: "2026-06-18T08:00:00.000Z",
}

describe("LinksOverview", () => {
  it("shows the initial loading state", () => {
    render(
      <LinksOverview
        error={null}
        isInitialLoading
        isRefreshing={false}
        links={[]}
        onRetry={vi.fn()}
      />
    )

    expect(screen.getByRole("status", { name: "Loading links" })).toBeVisible()
  })

  it("shows the empty state", () => {
    render(
      <LinksOverview
        error={null}
        isInitialLoading={false}
        isRefreshing={false}
        links={[]}
        onRetry={vi.fn()}
      />
    )

    expect(screen.getByText("No links yet")).toBeVisible()
  })

  it("shows a retryable initial error", async () => {
    const onRetry = vi.fn()
    const user = userEvent.setup()
    render(
      <LinksOverview
        error="Unable to load links"
        isInitialLoading={false}
        isRefreshing={false}
        links={[]}
        onRetry={onRetry}
      />
    )

    expect(screen.getByRole("alert")).toHaveTextContent("Unable to load links")
    await user.click(screen.getByRole("button", { name: "Try again" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it("renders link details and visit counts", () => {
    render(
      <LinksOverview
        error={null}
        isInitialLoading={false}
        isRefreshing={false}
        links={[link]}
        onRetry={vi.fn()}
      />
    )

    expect(screen.getByRole("link", { name: link.shortUrl })).toHaveAttribute(
      "href",
      link.shortUrl
    )
    expect(screen.getByText(link.originalUrl)).toBeVisible()
    expect(screen.getByLabelText("3 visits")).toBeVisible()
  })
})
