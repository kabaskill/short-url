import { LinksOverview } from "@/components/links-overview"
import { ShortenForm } from "@/components/shorten-form"
import { useLinks } from "@/hooks/use-links"

export default function App() {
  const {
    error,
    isInitialLoading,
    isRefreshing,
    links,
    reconcileShortened,
    refresh,
  } = useLinks()

  return (
    <main className="min-h-svh overflow-hidden bg-background">
      <div className="mx-auto flex w-full max-w-3xl flex-col px-5 py-16 sm:px-8 sm:py-24">
        <header className="mb-10 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Kürzer 3000
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-balance text-muted-foreground">
            Makes your links shorter and your life easier
          </p>
        </header>

        <ShortenForm onShortened={reconcileShortened} />
        <LinksOverview
          error={error}
          isInitialLoading={isInitialLoading}
          isRefreshing={isRefreshing}
          links={links}
          onRetry={() => void refresh()}
        />
      </div>
    </main>
  )
}
