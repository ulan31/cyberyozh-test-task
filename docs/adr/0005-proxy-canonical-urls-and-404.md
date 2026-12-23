# ADR 0005. Proxy guard for canonical public URLs and server-rendered 404s

Status: accepted.

## Context

`next.config.ts` rewrites/redirects handle the public `/post-{id}` scheme, but
two edges remain:

1. Next.js rewrites match case-insensitively and ignore leading zeroes, so
   `/POST-5` and `/post-005` would render the same post under duplicate URLs.
2. With Cache Components + `ensureStatic = "navigation"`, an unknown id returns
   a real HTTP 404, but the not-found UI for an id that was not prerendered is
   completed on the client — without JavaScript the 404 body is a shell.

## Decision

Add a narrow `proxy.ts` that runs only for `/post-*` paths (static matcher
prefilter, the URL grammar still lives in `lib/routes.ts`):

- `matchPublicPostPath()` recognises the public URL in any case, with or
  without leading zeroes. If it differs from the canonical form, the Proxy
  answers one `308` with the query string preserved:
  - `/POST-5` → `/post-5`
  - `/post-007` → `/post-7`
  - `/post-007-comments` → `/post-7-comments`
- Malformed ids (`/post-0`, `/post-abc`, `/post-1-extra`) fall through to
  Next.js and get the normal 404.
- For a well-formed id, `lib/post-exists.ts` checks an in-memory `Set` of all
  post ids. The set is fetched with **one** `GET /posts` per hour per instance
  (concurrent refreshes share one request, failures back off for 30 s and fail
  open). Probing `/post-1 … /post-1000000` therefore costs at most one upstream
  request per TTL, not one per probe.
- An unknown id is rewritten to `/__post-not-found` with status `404`; that
  unmatched path renders the root `not-found.tsx` completely on the server, so
  the 404 status **and** the full UI are present in the HTML even without
  JavaScript.

## Consequences

- One canonical URL per post, stricter than rewrites alone; the case-sensitivity
  caveat is gone.
- Unknown ids no longer depend on client JavaScript to show the 404 page.
- First request on a cold instance waits for one `/posts` fetch (8 s timeout,
  fail-open); afterwards the check is a Set lookup. Since the Proxy only runs
  for `/post-*`, the feed and API routes are unaffected.
- Proxy unit tests cover the pure matcher, the post-exists cache/backoff/failure
  paths, and E2E covers the redirect/404 matrix on desktop, mobile and no-JS.
