# ADR 0003. Show More as URL state (`/?page=N`) with RSC navigation

Status: accepted.

## Context

The task asks for 12 posts on `/` and a Show More button that appends the next 12. The obvious client-side `fetch` + `useState` approach loses the expanded feed on reload, cannot be shared and needs JavaScript for a core feature. The task also rewards going beyond the minimum.

## Considered options

1. **Client component + `fetch('/api/posts?page=N')` + local state** (first implementation). Simple, but state is lost on reload, not shareable, needs a JSON route handler and does not work without JS.
2. **Link to `/?page=N+1` rendered on the server** — chosen.

## Decision

- `/?page=N` renders pages 1..N on the server from the cached data layer; page 1 is the clean `/` URL. `parsePageParam` rejects malformed values, and the page clamps the requested page to the real total (9), so `?page=999` shows all 100 posts instead of fanning out requests.
- "Show more" is a real `<Link href={feedHref(page + 1)} replace scroll={false} prefetch>` styled as a button:
  - without JS it performs a normal navigation through the server-rendered URL;
  - with JS, Next.js fetches only the new RSC payload and React appends the next 12 cards in place (`scroll={false}` keeps the reading position, `replace` keeps history clean);
  - `<Link prefetch>` makes the next page ready before the click;
  - `useLinkStatus()` shows a pending spinner on the link while the payload is in flight;
  - after navigation, focus moves to the first newly loaded story (`preventScroll`), the accessible "load more" pattern.
- The previous route stays mounted (hidden) via React Activity under Cache Components, and browser Back restores the expanded feed with its URL.
- Invalid page params fall back to page 1; the pager shows "Showing N of 100 stories" in a live region, an end state with all 100 loaded, and a page indicator.

## Consequences

- Reload, deep links, sharing and Back all preserve the expanded feed.
- Expanding to page N sends the markup for all shown cards (~120 KB at N=9), acceptable for a 100-item demo. A production feed would move to cursor pagination or virtualization.
- The JSON route handler `/api/posts` is no longer needed and was removed.

## Verification

- E2E (desktop + mobile): 12 → 24 cards, URL `?page=2`, focus on first new card, reload, Back restoration, deep links, `?page=999`, `?page=abc`.
- No-JS project: clicking the link expands to 24 and 36 cards; deep links and end states work without JavaScript.
