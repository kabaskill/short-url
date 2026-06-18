import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { ShortenForm } from "./shorten-form"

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

describe("ShortenForm", () => {
  it("provides an accessible name for the shortening region", () => {
    render(<ShortenForm />)

    expect(
      screen.getByRole("region", { name: "Create a short link" })
    ).toBeVisible()
  })

  it("validates the URL before sending a request", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch")
    const user = userEvent.setup()
    render(<ShortenForm />)

    await user.type(screen.getByLabelText("Destination URL"), "example.com")
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    expect(screen.getByRole("alert")).toHaveTextContent("Enter a complete URL")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("shows the returned short link and copies it", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(JSON.stringify(validResponse), { status: 201 })
    )
    const onShortened = vi.fn()
    const user = userEvent.setup()
    const writeText = vi.spyOn(navigator.clipboard, "writeText")
    render(<ShortenForm onShortened={onShortened} />)

    await user.type(
      screen.getByLabelText("Destination URL"),
      "https://example.com"
    )
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    const shortLink = await screen.findByRole("link", {
      name: validResponse.link.shortUrl,
    })
    expect(shortLink).toHaveAttribute("href", validResponse.link.shortUrl)
    expect(onShortened).toHaveBeenCalledWith(validResponse)

    await user.click(screen.getByRole("button", { name: "Copy short link" }))
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(validResponse.link.shortUrl)
      expect(screen.getByText("Copied")).toBeInTheDocument()
    })
  })

  it("disables submission while the request is pending", async () => {
    let resolveRequest: ((response: Response) => void) | undefined
    vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveRequest = resolve
        })
    )
    const user = userEvent.setup()
    render(<ShortenForm />)

    await user.type(
      screen.getByLabelText("Destination URL"),
      "https://example.com"
    )
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    expect(screen.getByRole("button", { name: "Shortening" })).toBeDisabled()

    resolveRequest?.(
      new Response(JSON.stringify(validResponse), { status: 201 })
    )
    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Shorten URL" })).toBeEnabled()
    })
  })

  it("shows backend errors and clears stale success output", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify(validResponse), { status: 201 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "INVALID_URL",
              message: "That destination cannot be shortened",
            },
          }),
          { status: 400 }
        )
      )
    const user = userEvent.setup()
    render(<ShortenForm />)
    const input = screen.getByLabelText("Destination URL")

    await user.type(input, "https://example.com")
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))
    await screen.findByText("Your short link is ready")

    await user.clear(input)
    await user.type(input, "https://example.org")
    await user.click(screen.getByRole("button", { name: "Shorten URL" }))

    expect(
      await screen.findByText("That destination cannot be shortened")
    ).toBeInTheDocument()
    expect(
      screen.queryByText("Your short link is ready")
    ).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
