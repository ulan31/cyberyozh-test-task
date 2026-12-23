/**
 * URL contract for the publication — pure helpers shared by Server Components,
 * Client Components, route handlers, tests and `next.config.ts` (so this file
 * must stay free of framework imports).
 *
 * Next.js dynamic segments (`[id]`) must occupy a whole path segment, so a
 * folder like `app/post-[id]` would be a static segment with that literal name.
 * The pages therefore live at ordinary internal routes:
 *
 *   app/posts/[id]/page.tsx            → /posts/:id
 *   app/posts/[id]/comments/page.tsx   → /posts/:id/comments
 *
 * `next.config.ts` rewrites the public URLs onto those internal routes and
 * permanently redirects internal URLs back to the public ones, so every page
 * has exactly one canonical address.
 */

/** Feed page size (also the number of posts added by each "Show more"). */
export const POSTS_PER_PAGE = 12

/** Positive integers without leading zeroes: 1, 2, …, 100, … */
export const POSITIVE_ID_PATTERN = '[1-9]\\d*'

/**
 * Parse a positive, canonical post id.
 * Rejects leading zeroes ("01"), zero, negatives, decimals and unsafe integers.
 */
export function parsePostId(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null
  const id = Number(raw)
  return Number.isSafeInteger(id) ? id : null
}

/**
 * Parse the home feed page from `?page=`. Everything invalid or below 1 falls
 * back to page 1. The upper bound is clamped by the page against the real total.
 */
export function parsePageParam(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (!value || !/^[1-9]\d*$/.test(value)) return 1
  const page = Number(value)
  return Number.isSafeInteger(page) ? page : Number.MAX_SAFE_INTEGER
}

/** Canonical href for a post page. */
export function postHref(id: number): `/post-${number}` {
  return `/post-${id}`
}

/** Canonical href for a comments page. */
export function commentsHref(id: number): `/post-${number}-comments` {
  return `/post-${id}-comments`
}

/** Href for the feed expanded to `page` (page 1 is the clean root URL). */
export function feedHref(page: number): string {
  return page > 1 ? `/?page=${page}` : '/'
}

const PUBLIC_POST_PATH = /^\/post-0*([1-9]\d*)(-comments)?$/i

export interface PublicPostPath {
  id: number
  page: 'post' | 'comments'
  canonical: string
}

/**
 * Recognise a public post URL in any letter case, with or without leading
 * zeroes, and return its canonical lowercase form. Used by the Proxy so the
 * URL grammar stays defined only in this module.
 */
export function matchPublicPostPath(pathname: string): PublicPostPath | null {
  const match = PUBLIC_POST_PATH.exec(pathname)
  if (!match?.[1]) return null

  const id = Number(match[1])
  if (!Number.isSafeInteger(id)) return null

  const page: PublicPostPath['page'] = match[2] ? 'comments' : 'post'
  return { id, page, canonical: page === 'post' ? postHref(id) : commentsHref(id) }
}

/** Public URLs → internal App Router routes (checked by the Next.js router). */
export const publicPostRewrites = [
  {
    source: `/post-:id(${POSITIVE_ID_PATTERN})-comments`,
    destination: '/posts/:id/comments',
  },
  {
    source: `/post-:id(${POSITIVE_ID_PATTERN})`,
    destination: '/posts/:id',
  },
]

/** Internal routes redirect permanently to the public URLs (one canonical address per page). */
export const internalPostRedirects = [
  {
    source: `/posts/:id(${POSITIVE_ID_PATTERN})/comments`,
    destination: '/post-:id-comments',
    permanent: true,
  },
  {
    source: `/posts/:id(${POSITIVE_ID_PATTERN})`,
    destination: '/post-:id',
    permanent: true,
  },
]
