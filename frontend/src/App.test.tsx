import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import App from "./App"

const firstLink = {
  id: "d53104a2-72b1-444f-bd84-718e9a259584",
  code: "first123",
  originalUrl: "https://example.com/first",
  shortUrl: "http://localhost:3000/r/first123",
  visitCount: 0,
  createdAt: "2026-06-18T08:00:00.000Z",
}

const secondLink = {
  id: "a4695833-e4e1-45b2-85aa-af674738ac92",
  code: "second12",
  originalUrl: "https://example.com/second",
  shortUrl: "http://localhost:3000/r/second12",
  visitCount: 0,
  createdAt: "2026-06-18T09:00:00.000Z",
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("App links integration", () => {
  it("loads links and inserts a newly shortened link", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        jsonResponse({
          links: [firstLink],
        })
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            created: true,
            link: secondLink,
          },
          201
        )
      )
    const user = userEvent.setup()
    render(<App />)

    expect(
      await screen.findByRole("link", { name: firstLink.shortUrl })
    ).toBeVisible()

    await user.type(
      screen.getByLabelText("Destination URL"),
      secondLink.originalUrl
    )
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    const overview = screen.getByRole("region", { name: "Your links" })
    expect(
      await within(overview).findByRole("link", {
        name: secondLink.shortUrl,
      })
    ).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("reconciles visit counts when the window regains focus", async () => {
    const visitedLink = {
      ...firstLink,
      visitCount: 1,
    }
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ links: [firstLink] }))
      .mockResolvedValueOnce(jsonResponse({ links: [visitedLink] }))
    render(<App />)

    expect(await screen.findByLabelText("0 visits")).toBeVisible()

    fireEvent.focus(window)

    expect(await screen.findByLabelText("1 visit")).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it("keeps a new link when an older list request finishes later", async () => {
    let resolveInitialLoad: ((response: Response) => void) | undefined
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementationOnce(
        () =>
          new Promise<Response>((resolve) => {
            resolveInitialLoad = resolve
          })
      )
      .mockResolvedValueOnce(
        jsonResponse(
          {
            created: true,
            link: secondLink,
          },
          201
        )
      )
    const user = userEvent.setup()
    render(<App />)

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledOnce()
    })
    await user.type(
      screen.getByLabelText("Destination URL"),
      secondLink.originalUrl
    )
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    const overview = screen.getByRole("region", { name: "Your links" })
    expect(
      await within(overview).findByRole("link", {
        name: secondLink.shortUrl,
      })
    ).toBeVisible()

    resolveInitialLoad?.(jsonResponse({ links: [] }))

    await waitFor(() => {
      expect(
        within(overview).getByRole("link", {
          name: secondLink.shortUrl,
        })
      ).toBeVisible()
    })
  })

  it("refreshes when the page becomes visible", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ links: [firstLink] }))
      .mockResolvedValueOnce(
        jsonResponse({
          links: [{ ...firstLink, visitCount: 2 }],
        })
      )
    render(<App />)

    await screen.findByLabelText("0 visits")
    const visibilityState = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("visible")

    fireEvent(document, new Event("visibilitychange"))

    expect(await screen.findByLabelText("2 visits")).toBeVisible()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    visibilityState.mockRestore()
  })

  it("keeps existing links visible when a background refresh fails", async () => {
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(jsonResponse({ links: [firstLink] }))
      .mockRejectedValueOnce(new TypeError("Network failure"))
    render(<App />)

    expect(
      await screen.findByRole("link", { name: firstLink.shortUrl })
    ).toBeVisible()
    fireEvent.focus(window)

    expect(
      await screen.findByText(
        "Unable to reach the server. Check your connection and try again."
      )
    ).toBeVisible()
    expect(screen.getByRole("link", { name: firstLink.shortUrl })).toBeVisible()
  })

  it("allows retrying an initial load error", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("Network failure"))
      .mockResolvedValueOnce(jsonResponse({ links: [] }))
    const user = userEvent.setup()
    render(<App />)

    expect(await screen.findByRole("alert")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Try again" }))

    await waitFor(() => {
      expect(screen.getByText("No links yet")).toBeVisible()
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  })
}
