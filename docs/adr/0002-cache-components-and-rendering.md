# ADR 0002. Cache Components, explicit caching and static prerendering

Status: accepted.

## Context

Next.js 16 enables Cache Components and Partial Prefetching by default in new apps. Data fetching is dynamic unless marked cacheable with `'use cache'`; routes must avoid request-time work if they declare `ensureStatic = "navigation"`. The demo dataset is static (100 posts, 5 comments each), so almost everything can be prerendered, while the home feed depends on `?page`.

## Decision

- `next.config.ts` enables `cacheComponents: true` and `partialPrefetching: true`.
- `lib/api.ts` is a `server-only` transport client: plain `fetch` with Zod validation, 12 s timeout and up to three attempts (250 ms / 750 ms backoff) for idempotent GETs. It does no caching itself.
- `lib/queries.ts` is the cached data layer, built from `'use cache'` functions with `cacheLife('days')` and `cacheTag`:
  - `getPostsCatalog()` → tag `posts`
  - `getFeedPage(page)` → tags `posts`, `posts-page-{page}`
  - `getPost(id)` → tags `posts`, `post-{id}`
  - `getComments(postId)` → tag `comments-{postId}`
- Post and comments pages export `generateStaticParams()` and `ensureStatic = "navigation"`; the build prerenders 100 post pages, 100 comment pages, post OG images, `sitemap.xml` and `feed.xml` (about 310 static outputs).
- The home page reads `searchParams` for `?page`, so it is request-time data. It opts out of instant validation (`instant = false`) and renders blocking from cached pages, which keeps the complete post list in the HTML for no-JS users and crawlers. Each feed page is cached independently, so expanding to page N never refetches earlier pages and cannot fan out beyond the real 9 pages.
- A production build therefore needs the upstream API (or the local mock, `JSONPLACEHOLDER_API_URL`), while every request after the build is served from static/cached output.
- `error.tsx` uses the stable Next.js 16.3 `retry()` prop, which re-fetches the failed segment instead of just re-rendering the stale tree.
- React Compiler is enabled (`reactCompiler: true`) for automatic memoization of Client Components.

## Trade-offs

- Build depends on API availability; three retries per GET make it resilient, and E2E builds against the local mock for deterministic CI.
- Unknown ids that were not prerendered are generated on demand and cached as 404 outputs — a deliberate trade-off instead of hiding new posts behind a cached catalogue. If needed, a CDN rate limit in front of the app bounds cache growth.
- JSONPlaceholder is immutable demo data, so `cacheLife('days')` is intentional; a real product would use shorter lifetimes or tag invalidation on writes.

## Verification

- `tests/queries.test.ts` asserts slicing, tag/lifecycle calls and 404 handling.
- `tests/api.test.ts` covers retries, timeouts, invalid JSON and schema failures.
- E2E asserts that the feed, post and comment data render from the production build and that RSS/sitemap/OG routes respond.
