'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { Home, RefreshCw } from 'lucide-react'

export default function ErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string }
  retry: () => void
}) {
  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start px-5 py-24 sm:px-8 sm:py-32">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
        Error · Upstream unavailable
      </p>
      <h1 className="mt-4 font-serif text-5xl leading-[0.98] sm:text-6xl">
        The story couldn&apos;t be <em className="text-accent">fetched.</em>
      </h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
        JSONPlaceholder didn&apos;t answer in time, or returned something unexpected. Give it another
        try — it&apos;s usually back in a moment.
      </p>
      {error.digest ? (
        <p className="mt-3 font-mono text-xs text-muted">Reference: {error.digest}</p>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        {/* retry() re-fetches the segment's data; reset() would only re-render the stale tree. */}
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-sm font-semibold text-paper transition hover:bg-accent"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </button>
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-line-strong px-5 py-3 text-sm font-semibold text-ink transition hover:border-ink hover:bg-surface"
        >
          <Home className="h-4 w-4" aria-hidden="true" />
          Back home
        </Link>
      </div>
    </div>
  )
}
