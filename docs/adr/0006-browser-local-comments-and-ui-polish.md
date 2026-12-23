# ADR 0006. Browser-local comments, live discussion count, theme and keyboard polish

Status: accepted.

## Context

JSONPlaceholder never persists writes, so comments created through the form
only exist in the browser. The first version kept them in action state +
`sessionStorage` per tab: a reload kept them, but another tab or the post page
did not know about them, and the post page CTA count stayed at the API count.
The site was also light-only and posts had no keyboard navigation.

## Decision

- **`localStorage` + `storage` events** (`lib/comment-store.ts`): the external
  store used by `useSyncExternalStore` now reads/writes
  `placeholder:comments:v1:{postId}` in `localStorage` and subscribes to the
  `storage` event for that key (and `key === null` for `clear()`). Snapshots are
  cached by the raw storage string, so `getSnapshot` returns a stable array
  while storage is unchanged and picks up changes written by other tabs.
  Hydration stays safe because `getServerSnapshot` returns a stable empty
  array.
- **Live discussion summary** (`components/discussion-summary.tsx`): the post
  page CTA counts API comments plus locally stored ones and shows them in the
  avatar stack. On return from the comments page or when another tab posts, the
  count updates via the same store.
- **Dark / light theme** (`components/theme-toggle.tsx` + inline script in the
  root layout): the saved choice (or `prefers-color-scheme`) is applied as
  `data-theme` before first paint, so there is no flash. Both icons are always
  rendered and swapped in CSS — no hydration mismatch. Dark palette overrides
  the Tailwind 4 theme tokens; footer, comments CTA and form panel use fixed
  `night`/`cream` tokens so they stay dark surfaces in both themes, and solid
  accent buttons use a fixed `accent-solid` token so white text keeps WCAG AA
  contrast in both palettes.
- **← / → post navigation** (`components/post-arrow-keys.tsx`): a layout-effect
  keydown listener navigates to the previous/next post, ignoring modifier
  keys, key repeats, events already handled, and interactive fields
  (`input`, `textarea`, `select`, `contenteditable`). Nav links expose
  `aria-keyshortcuts`.
- **React Compiler** enabled (`reactCompiler: true`) for automatic memoization
  of Client Components.

## Verification

- Unit tests: `comment-store.test.tsx` (merge/dedupe/cap, storage event from
  another tab, clear, malformed storage), `post-arrow-keys.test.tsx`,
  `post-exists.test.ts`, `routes.test.ts`.
- E2E: cross-tab sync updates the post page count 5 → 6; theme toggle persists
  across reload; ArrowRight/ArrowLeft navigate `/post-1` ↔ `/post-2`.
- axe WCAG 2.1 A/AA passes with zero violations in both light and dark themes,
  including the validation-error state of the comment form.
