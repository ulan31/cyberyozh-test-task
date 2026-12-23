/*
 * Existence check for the Proxy (runs before rendering, so it can answer with
 * a real 404 status and a fully server-rendered not-found page — once a Cache
 * Components page starts streaming its static shell, the status is locked and
 * the not-found UI may only be drawn on the client).
 *
 * Probing /post-1 … /post-1_000_000 must not cause a million upstream
 * requests, so we keep the set of all post ids (one GET /posts) in memory for
 * an hour. Concurrent refreshes share one request; a failed refresh backs off
 * for 30 seconds; if there is no data at all we fail open and let the page's
 * own not-found/error handling take over.
 */

const DEFAULT_API_BASE_URL = 'https://jsonplaceholder.typicode.com'
const TTL_MS = 60 * 60 * 1000
const RETRY_AFTER_MS = 30 * 1000
const FETCH_TIMEOUT_MS = 8_000

interface PostExistsDeps {
  fetchImpl?: typeof fetch
  now?: () => number
}

interface State {
  ids: Set<number> | null
  expires: number
  pending: Promise<void> | null
}

const state: State = { ids: null, expires: 0, pending: null }

function apiBaseUrl(): string {
  return (process.env.JSONPLACEHOLDER_API_URL?.trim() || DEFAULT_API_BASE_URL).replace(/\/+$/, '')
}

export async function postExists(id: number, deps: PostExistsDeps = {}): Promise<boolean> {
  const fetchImpl = deps.fetchImpl ?? fetch
  const now = deps.now ?? Date.now

  if (state.expires <= now()) {
    state.pending ??= refresh(fetchImpl, now).finally(() => {
      state.pending = null
    })

    // Serve a stale set while refreshing; wait only when there is nothing yet.
    if (!state.ids) await state.pending
  }

  // Fail open: the page itself still validates the id and can render 404.
  return state.ids ? state.ids.has(id) : true
}

async function refresh(fetchImpl: typeof fetch, now: () => number): Promise<void> {
  try {
    const response = await fetchImpl(`${apiBaseUrl()}/posts`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`JSONPlaceholder responded with ${response.status}`)

    const payload: unknown = await response.json()
    if (!Array.isArray(payload)) throw new Error('JSONPlaceholder returned a non-array')

    const ids = payload.flatMap((item) => {
      const id =
        typeof item === 'object' && item !== null ? (item as { id?: unknown }).id : undefined
      return typeof id === 'number' && Number.isSafeInteger(id) && id > 0 ? [id] : []
    })
    if (ids.length === 0) throw new Error('JSONPlaceholder returned no post ids')

    state.ids = new Set(ids)
    state.expires = now() + TTL_MS
  } catch {
    // Keep a stale set if we have one; otherwise back off before retrying.
    state.expires = now() + RETRY_AFTER_MS
  }
}

/** Test helper: clear the in-memory cache and back-off. */
export function resetPostExists(): void {
  state.ids = null
  state.expires = 0
  state.pending = null
}
