'use client'

import { useEffect, useRef } from 'react'
import Link, { useLinkStatus } from 'next/link'
import { ArrowDown, LoaderCircle } from 'lucide-react'
import { feedHref, POSTS_PER_PAGE } from '@/lib/routes'

interface FeedPagerProps {
  /** Feed page currently rendered by the server (`?page=`). */
  page: number
  shown: number
  total: number
  totalPages: number
  hasMore: boolean
}

/**
 * "Show more" is a real link to `/?page=N+1`: it works without JavaScript,
 * survives reloads and the Back button, and can be shared as a deep link.
 * With JavaScript, Next.js fetches only the new RSC payload, React appends the
 * next 12 cards in place (`scroll={false}` keeps the position, `replace` keeps
 * the history clean), and focus moves to the first new story.
 */
export function FeedPager({ page, shown, total, totalPages, hasMore }: FeedPagerProps) {
  const focusFirstNewStory = useRef(false)

  useEffect(() => {
    if (!focusFirstNewStory.current) return
    focusFirstNewStory.current = false

    const links = document.querySelectorAll<HTMLAnchorElement>('#post-feed article a')
    links[(page - 1) * POSTS_PER_PAGE]?.focus({ preventScroll: true })
  }, [page])

  const loadedLabel = hasMore
    ? `Showing ${shown} of ${total} stories`
    : `All ${total} stories loaded`

  return (
    <div className="mt-11 flex flex-col items-center gap-4">
      {hasMore ? (
        <Link
          href={feedHref(page + 1)}
          replace
          scroll={false}
          prefetch
          aria-controls="post-feed"
          onClick={() => {
            focusFirstNewStory.current = true
          }}
          className="group inline-flex min-w-52 items-center justify-center gap-2.5 rounded-full bg-ink px-7 py-4 text-sm font-semibold text-paper transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <PendingSpinner />
          Show more
          <ArrowDown
            className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5"
            aria-hidden="true"
          />
        </Link>
      ) : (
        <p className="inline-flex items-center gap-2 rounded-full border border-moss/25 bg-moss-soft px-5 py-3 text-sm font-medium text-moss">
          You&apos;ve reached the end — every story is on the page.
        </p>
      )}

      <p
        className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted"
        role="status"
        aria-live="polite"
      >
        {loadedLabel}
      </p>
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.18em] text-muted">
        Page {page} of {totalPages} · {POSTS_PER_PAGE} per batch
      </p>
    </div>
  )
}

/** Spinner shown while the next page's RSC payload is in flight (React 19 `useLinkStatus`). */
function PendingSpinner() {
  const { pending } = useLinkStatus()
  if (!pending) return null
  return <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
}
