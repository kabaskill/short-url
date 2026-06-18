import { useCallback, useEffect, useRef, useState } from "react"

import {
  ApiError,
  getLinks,
  type PublicLink,
  type ShortenResponse,
} from "@/lib/api"

export interface LinksState {
  error: string | null
  isInitialLoading: boolean
  isRefreshing: boolean
  links: PublicLink[]
  reconcileShortened: (result: ShortenResponse) => void
  refresh: () => Promise<void>
}

export function useLinks(): LinksState {
  const [links, setLinks] = useState<PublicLink[]>([])
  const [isInitialLoading, setIsInitialLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedRef = useRef(false)
  const requestIdRef = useRef(0)

  const loadLinks = useCallback(async () => {
    const requestId = ++requestIdRef.current

    if (hasLoadedRef.current) {
      setIsRefreshing(true)
    } else {
      setIsInitialLoading(true)
    }

    setError(null)

    try {
      const nextLinks = await getLinks()

      if (requestId !== requestIdRef.current) {
        return
      }

      setLinks((currentLinks) => mergeLinks(currentLinks, nextLinks))
      hasLoadedRef.current = true
    } catch (requestError) {
      if (requestId !== requestIdRef.current) {
        return
      }

      setError(getErrorMessage(requestError))
    } finally {
      if (requestId === requestIdRef.current) {
        setIsInitialLoading(false)
        setIsRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadLinks()
    }, 0)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [loadLinks])

  useEffect(() => {
    function handleFocus() {
      void loadLinks()
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void loadLinks()
      }
    }

    window.addEventListener("focus", handleFocus)
    document.addEventListener("visibilitychange", handleVisibilityChange)

    return () => {
      window.removeEventListener("focus", handleFocus)
      document.removeEventListener("visibilitychange", handleVisibilityChange)
    }
  }, [loadLinks])

  const reconcileShortened = useCallback((result: ShortenResponse) => {
    setLinks((currentLinks) => {
      const remainingLinks = currentLinks.filter(
        (link) => link.id !== result.link.id
      )

      return [result.link, ...remainingLinks].sort(compareLinksNewestFirst)
    })
    hasLoadedRef.current = true
    setIsInitialLoading(false)
    setError(null)
  }, [])

  return {
    error,
    isInitialLoading,
    isRefreshing,
    links,
    reconcileShortened,
    refresh: loadLinks,
  }
}

function compareLinksNewestFirst(left: PublicLink, right: PublicLink): number {
  return (
    new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()
  )
}

function mergeLinks(
  currentLinks: PublicLink[],
  serverLinks: PublicLink[]
): PublicLink[] {
  const linksById = new Map(
    currentLinks.map((link) => [link.id, link] as const)
  )

  for (const link of serverLinks) {
    linksById.set(link.id, link)
  }

  return Array.from(linksById.values()).sort(compareLinksNewestFirst)
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message
  }

  return "Unable to load your links. Please try again."
}
