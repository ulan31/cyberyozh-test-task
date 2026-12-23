import { NextResponse, type NextRequest } from 'next/server'
import { postExists } from '@/lib/post-exists'
import { matchPublicPostPath } from '@/lib/routes'

/*
 * Routing is split in two layers:
 *
 * 1. `next.config.ts` rewrites/redirects map the public `/post-{id}` URLs onto
 *    the internal App Router folders (declarative, no per-request cost).
 * 2. This Proxy only guards public post URLs:
 *    - canonical spelling: `/POST-1` and `/post-007` redirect (308) to
 *      `/post-1` and `/post-7`, so every resource has one address;
 *    - existence: an id the API does not know is rewritten to an unmatched
 *      path with a real 404 status, which renders the root `not-found.tsx`
 *      completely on the server (even without JavaScript). Known ids are
 *      served from a cached set of all post ids — one `GET /posts` per hour,
 *      independent of how many ids a visitor probes.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const match = matchPublicPostPath(pathname)
  if (!match) return NextResponse.next()

  if (pathname !== match.canonical) {
    const url = new URL(`${match.canonical}${request.nextUrl.search}`, request.url)
    return NextResponse.redirect(url, 308)
  }

  if (await postExists(match.id)) return NextResponse.next()

  // A path no route handles: renders app/not-found.tsx with a 404 status.
  return NextResponse.rewrite(new URL('/__post-not-found', request.url), { status: 404 })
}

export const config = {
  // Matchers must be static; this is a cheap pre-filter for any case of "post-".
  matcher: '/:path([pP][oO][sS][tT]-.+)',
}
