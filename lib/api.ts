import 'server-only'
import type { z } from 'zod'
import {
  commentListSchema,
  commentSchema,
  postListSchema,
  postSchema,
  type Comment,
  type Post,
  type PostsPage,
} from '@/lib/schemas'
import { POSTS_PER_PAGE } from '@/lib/routes'
import type { CommentFormValues } from '@/lib/validation'

export const DEFAULT_API_BASE_URL = 'https://jsonplaceholder.typicode.com'
/** JSONPlaceholder can be slow from some regions, so leave generous headroom. */
const GET_TIMEOUT_MS = 12_000
const POST_TIMEOUT_MS = 25_000
/** GET requests are idempotent: a couple of retries hide transient hiccups (and protect builds). */
const GET_ATTEMPTS = 3
const GET_RETRY_DELAYS_MS = [250, 750]
/**
 * JSONPlaceholder doesn't persist writes, so a retried POST cannot create a
 * duplicate comment. With a real API this should be off (or use an
 * idempotency key) to avoid double-posting.
 */
const POST_ATTEMPTS = 2

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

/** API origin, overridable for local mocks or a staging mirror. */
export function getApiBaseUrl(): string {
  const configured = process.env.JSONPLACEHOLDER_API_URL?.trim()
  return (configured || DEFAULT_API_BASE_URL).replace(/\/+$/, '')
}

export class ApiError extends Error {
  readonly path: string
  readonly status?: number

  constructor(message: string, options: { path: string; status?: number; cause?: unknown }) {
    super(message, { cause: options.cause })
    this.name = 'ApiError'
    this.path = options.path
    this.status = options.status
  }
}

function parseId(id: number): number | null {
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

async function fetchJson<T>(path: string, schema: z.ZodType<T>): Promise<T>
async function fetchJson<T>(
  path: string,
  schema: z.ZodType<T>,
  options: { allowNotFound: true },
): Promise<T | null>
async function fetchJson<T>(
  path: string,
  schema: z.ZodType<T>,
  options: { allowNotFound?: boolean } = {},
): Promise<T | null> {
  const url = `${getApiBaseUrl()}${path}`
  let response: Response | null = null
  let lastError: unknown

  for (let attempt = 1; attempt <= GET_ATTEMPTS; attempt += 1) {
    try {
      const candidate = await fetch(url, {
        headers: { Accept: 'application/json' },
        // Caching lives in the `'use cache'` query layer (`lib/queries.ts`).
        cache: 'no-store',
        signal: AbortSignal.timeout(GET_TIMEOUT_MS),
      })

      if ((candidate.status >= 500 || candidate.status === 429) && attempt < GET_ATTEMPTS) {
        lastError = new ApiError(
          `JSONPlaceholder responded with ${candidate.status} for ${path}.`,
          { path, status: candidate.status },
        )
        await wait(GET_RETRY_DELAYS_MS[attempt - 1] ?? 750)
        continue
      }

      response = candidate
      break
    } catch (error) {
      lastError = error
      if (attempt < GET_ATTEMPTS) {
        await wait(GET_RETRY_DELAYS_MS[attempt - 1] ?? 750)
      }
    }
  }

  if (response === null) {
    throw new ApiError(`Could not reach JSONPlaceholder for ${path}.`, {
      path,
      cause: lastError,
    })
  }

  if (response.status === 404 && options.allowNotFound) return null

  if (!response.ok) {
    throw new ApiError(`JSONPlaceholder responded with ${response.status} for ${path}.`, {
      path,
      status: response.status,
    })
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    throw new ApiError(`JSONPlaceholder returned invalid JSON for ${path}.`, {
      path,
      status: response.status,
      cause: error,
    })
  }

  const parsed = schema.safeParse(payload)
  if (!parsed.success) {
    throw new ApiError(`JSONPlaceholder returned an unexpected shape for ${path}.`, {
      path,
      status: response.status,
      cause: parsed.error,
    })
  }

  return parsed.data
}

/** GET /posts — all posts (JSONPlaceholder has no server-side pagination on this endpoint). */
export async function getPosts(): Promise<Post[]> {
  return fetchJson('/posts', postListSchema)
}

/** GET /posts/{id} — `null` when the post does not exist. */
export async function getPost(id: number): Promise<Post | null> {
  const safeId = parseId(id)
  if (safeId === null) return null

  return fetchJson(`/posts/${safeId}`, postSchema, { allowNotFound: true })
}

/** GET /posts/{id}/comments */
export async function getComments(postId: number): Promise<Comment[]> {
  const safeId = parseId(postId)
  if (safeId === null) return []

  return fetchJson(`/posts/${safeId}/comments`, commentListSchema)
}

/**
 * One page of posts, sliced from the `/posts` response.
 * `page` is 1-based; out-of-range pages return an empty list with `hasMore: false`.
 */
export async function getPostsPage(page = 1): Promise<PostsPage> {
  const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1
  const allPosts = await getPosts()
  const total = allPosts.length
  const totalPages = Math.ceil(total / POSTS_PER_PAGE)
  const start = (safePage - 1) * POSTS_PER_PAGE
  const posts = allPosts.slice(start, start + POSTS_PER_PAGE)

  return {
    posts,
    page: safePage,
    pageSize: POSTS_PER_PAGE,
    total,
    totalPages,
    hasMore: safePage < totalPages,
  }
}

/**
 * POST /posts/{id}/comments
 * JSONPlaceholder answers 201 with the created comment (id 501) but does not
 * actually store it — callers keep the returned object in client state.
 */
export async function createComment(
  postId: number,
  input: CommentFormValues,
): Promise<Comment> {
  const safeId = parseId(postId)
  if (safeId === null) {
    throw new ApiError('A valid post id is required to create a comment.', {
      path: `/posts/${postId}/comments`,
      status: 400,
    })
  }

  const path = `/posts/${safeId}/comments`
  const url = `${getApiBaseUrl()}${path}`
  const body = JSON.stringify({
    postId: safeId,
    name: input.name,
    email: input.email,
    body: input.body,
  })
  let response: Response | null = null
  let lastError: unknown

  for (let attempt = 1; attempt <= POST_ATTEMPTS; attempt += 1) {
    try {
      const candidate = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=UTF-8',
          Accept: 'application/json',
        },
        body,
        cache: 'no-store',
        signal: AbortSignal.timeout(POST_TIMEOUT_MS),
      })

      if (candidate.status >= 500 && attempt < POST_ATTEMPTS) {
        lastError = new ApiError(
          `JSONPlaceholder responded with ${candidate.status} for ${path}.`,
          { path, status: candidate.status },
        )
        await wait(250)
        continue
      }

      response = candidate
      break
    } catch (error) {
      lastError = error
      if (attempt < POST_ATTEMPTS) await wait(250)
    }
  }

  if (response === null) {
    throw new ApiError('Could not reach JSONPlaceholder to publish the comment.', {
      path,
      cause: lastError,
    })
  }

  if (!response.ok) {
    throw new ApiError(`JSONPlaceholder responded with ${response.status} for ${path}.`, {
      path,
      status: response.status,
    })
  }

  let payload: unknown
  try {
    payload = await response.json()
  } catch (error) {
    throw new ApiError(`JSONPlaceholder returned invalid JSON for ${path}.`, {
      path,
      status: response.status,
      cause: error,
    })
  }

  const parsed = commentSchema.safeParse(payload)
  if (!parsed.success) {
    throw new ApiError(`JSONPlaceholder returned an unexpected shape for ${path}.`, {
      path,
      status: response.status,
      cause: parsed.error,
    })
  }

  return { ...parsed.data, postId: safeId }
}
