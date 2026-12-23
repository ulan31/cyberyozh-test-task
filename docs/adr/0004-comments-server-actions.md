# ADR 0004. Comments via Server Function, optimistic preview and a session store

Status: accepted.

## Context

The comments page is static; the form must publish a comment to `POST /posts/{id}/comments` and show it immediately. JSONPlaceholder responds 201 with `id: 501` (and `postId` as a string) but does not persist writes. A real API would revalidate the comments tag; here the created comment has to live in the client.

## Decision

- **Submission** uses a Server Function (`app/posts/[id]/comments/actions.ts`) with `useActionState`, so CSRF checks, validation and the upstream call stay on the server. It:
  - treats the bound `postId` and `previous` action state as untrusted input: previous comments are re-validated item by item with Zod, filtered to this post and capped at 20;
  - rejects honeypot-filled submissions with a silent fake success and no upstream call;
  - validates fields with the shared Zod schema, checks the post exists, posts to JSONPlaceholder and returns a normalised `StoredComment` with a server-generated `clientKey` (because every upstream comment gets `id: 501`) and `createdAt`;
  - returns friendly errors while preserving previous comments.
- **Optimistic UI**: on submit the controlled form shows an optimistic "Sending…" card at the top of the list immediately. When the action resolves:
  - success replaces it with the real card ("You" badge), clears only the message field, keeps name/email for a follow-up, announces success with `role="status"`, and writes the comment to the tab store;
  - failure removes the preview, keeps the draft, sets field errors, focuses the first invalid field on client validation and announces the error with `role="alert"`.
- **Persistence across reloads**: `lib/comment-store.ts` is a small external store built on `useSyncExternalStore`:
  - server snapshot is a stable empty array, avoiding hydration mismatches (the server renders only API comments);
  - client snapshot merges action state with `localStorage` (newest first, deduplicated by `clientKey`, capped at 20) and syncs across tabs through `storage` events (ADR 0006);
  - writes happen in an effect only when an action returns new comments; storage failures degrade to in-memory state.
- **No-JS**: the submit button is disabled in SSR HTML until hydrated (`useSyncExternalStore` hydration flag) and `<noscript>` explains that posting requires JavaScript. Reading comments works without JS; submitting without JS could not show the result anyway because the page is static and the API does not persist writes.
- `ID`s use `useId()`; errors are wired via `aria-invalid` / `aria-describedby`.

## Verification

- `tests/comment-action.test.ts` covers validation, honeypot, unknown post, transient upstream retry, failure preserving state, tampered previous state and capping.
- `tests/comments-section.test.tsx` covers client validation + focus, optimistic preview, success reconciliation, rollback on failure and network rejection, field errors, silent honeypot and localStorage restore.
- E2E submits a slow comment (`[slow]` mock hook) and asserts the optimistic card before the 201, then persistence after reload or from another tab; a failing comment (`[fail]` hook) asserts rollback and retained draft. No-JS E2E checks the disabled button and `<noscript>` copy.
- axe (WCAG 2.1 A/AA) reports zero violations on the comments page, including the validation-error state.
