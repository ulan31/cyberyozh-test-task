import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  createComment,
  DEFAULT_API_BASE_URL,
  getComments,
  getPost,
  getPostsPage,
} from '@/lib/api'
import { POSTS_PER_PAGE } from '@/lib/routes'
import type { Comment, Post } from '@/lib/schemas'

const fetchMock = vi.fn<typeof fetch>()

function makePost(id: number): Post {
  return {
    userId: (id % 10) + 1,
    id,
    title: `Post title ${id}`,
    body: `Post body ${id}`,
  }
}

function makeComment(postId: number, id: number): Comment {
  return {
    postId,
    id,
    name: `Commenter ${id}`,
    email: `commenter${id}@example.com`,
    body: `Comment body ${id}`,
  }
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const allPosts = Array.from({ length: 100 }, (_, index) => makePost(index + 1))

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  vi.stubEnv('JSONPLACEHOLDER_API_URL', '')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('getPostsPage', () => {
  it('slices the first page (12 posts) out of the cached /posts response', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    const page = await getPostsPage()

    expect(page.posts).toHaveLength(POSTS_PER_PAGE)
    expect(page.posts.map((post) => post.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(page).toMatchObject({
      page: 1,
      pageSize: 12,
      total: 100,
      totalPages: 9,
      hasMore: true,
    })
  })

  it('returns the shorter last page with hasMore=false', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    const page = await getPostsPage(9)

    expect(page.posts.map((post) => post.id)).toEqual([97, 98, 99, 100])
    expect(page.hasMore).toBe(false)
    expect(page.page).toBe(9)
  })

  it('returns an empty page beyond the end', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    const page = await getPostsPage(10)

    expect(page.posts).toEqual([])
    expect(page.hasMore).toBe(false)
  })

  it('normalizes invalid page numbers to page 1', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(allPosts))

    expect((await getPostsPage(0)).page).toBe(1)
    expect((await getPostsPage(-3)).page).toBe(1)
    expect((await getPostsPage(Number.NaN)).page).toBe(1)
  })

  it('handles an empty upstream list', async () => {
    fetchMock.mockResolvedValue(jsonResponse([]))

    const page = await getPostsPage(1)

    expect(page).toMatchObject({ posts: [], total: 0, totalPages: 0, hasMore: false })
  })

  it('calls /posts as a server-side fetch with an abort signal', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    await getPostsPage(1)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe(`${DEFAULT_API_BASE_URL}/posts`)
    expect(init).toMatchObject({
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    })
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })
})

describe('getPost', () => {
  it('parses a single post', async () => {
    fetchMock.mockResolvedValue(jsonResponse(makePost(5)))

    await expect(getPost(5)).resolves.toEqual(makePost(5))
    expect(fetchMock).toHaveBeenCalledWith(
      `${DEFAULT_API_BASE_URL}/posts/5`,
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('returns null for a missing post (404)', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 404))

    await expect(getPost(999)).resolves.toBeNull()
  })

  it('returns null for invalid ids without calling the API', async () => {
    await expect(getPost(0)).resolves.toBeNull()
    await expect(getPost(-1)).resolves.toBeNull()
    await expect(getPost(1.5)).resolves.toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('throws ApiError for non-404 errors', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, 403))

    await expect(getPost(1)).rejects.toBeInstanceOf(ApiError)
  })
})

describe('getComments', () => {
  it('parses a comment list', async () => {
    const comments = [makeComment(1, 1), makeComment(1, 2)]
    fetchMock.mockResolvedValue(jsonResponse(comments))

    await expect(getComments(1)).resolves.toEqual(comments)
  })

  it('rejects an unexpected payload shape', async () => {
    fetchMock.mockResolvedValue(jsonResponse([{ id: 'not-a-number' }]))

    await expect(getComments(1)).rejects.toMatchObject({
      name: 'ApiError',
      message: expect.stringContaining('unexpected shape'),
    })
  })
})

describe('retries and error handling', () => {
  it('retries a failed GET once and succeeds on the second attempt', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('network down'))
      .mockResolvedValueOnce(jsonResponse(makePost(3)))

    await expect(getPost(3)).resolves.toEqual(makePost(3))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('retries once on a 5xx response', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse({ error: 'oops' }, 503))
      .mockResolvedValueOnce(jsonResponse(makePost(3)))

    await expect(getPost(3)).resolves.toEqual(makePost(3))
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('throws ApiError after three failed attempts', async () => {
    fetchMock.mockRejectedValue(new TypeError('network down'))

    await expect(getPost(3)).rejects.toSatisfy((error: unknown) => {
      return error instanceof ApiError && error.message.includes('Could not reach')
    })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('throws ApiError on repeated 5xx responses', async () => {
    fetchMock.mockImplementation(async () => jsonResponse({ error: 'oops' }, 500))

    await expect(getPost(3)).rejects.toMatchObject({ name: 'ApiError', status: 500 })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('throws ApiError when the response is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<html>oops</html>', { status: 200 }))

    await expect(getPost(3)).rejects.toMatchObject({
      name: 'ApiError',
      message: expect.stringContaining('invalid JSON'),
    })
  })
})

describe('createComment', () => {
  const input = { name: 'Ada Lovelace', email: 'ada@example.com', body: 'First!' }

  it('posts JSON and normalizes the string postId JSONPlaceholder returns', async () => {
    // Real JSONPlaceholder responds with postId as a string on POST.
    fetchMock.mockResolvedValue(
      jsonResponse({ postId: '7', id: 501, name: input.name, email: input.email, body: input.body }, 201),
    )

    const comment = await createComment(7, input)

    expect(comment).toEqual({ postId: 7, id: 501, ...input })
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe(`${DEFAULT_API_BASE_URL}/posts/7/comments`)
    expect(init).toMatchObject({
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json; charset=UTF-8',
        Accept: 'application/json',
      },
    })
    expect(JSON.parse(String(init?.body))).toEqual({ postId: 7, ...input })
  })

  it('retries a failed POST once and surfaces upstream failures', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'nope' }, 500))

    await expect(createComment(7, input)).rejects.toMatchObject({ name: 'ApiError', status: 500 })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('recovers when the first POST attempt fails transiently', async () => {
    fetchMock
      .mockRejectedValueOnce(new TypeError('socket hang up'))
      .mockResolvedValueOnce(
        jsonResponse({ postId: '7', id: 501, name: input.name, email: input.email, body: input.body }, 201),
      )

    await expect(createComment(7, input)).resolves.toEqual({ postId: 7, id: 501, ...input })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('throws ApiError after two failed POST attempts', async () => {
    fetchMock.mockRejectedValue(new TypeError('socket hang up'))

    await expect(createComment(7, input)).rejects.toMatchObject({
      name: 'ApiError',
      message: expect.stringContaining('Could not reach'),
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('validates the id before calling the API', async () => {
    await expect(createComment(0, input)).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects malformed POST responses', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 501 }, 201))

    await expect(createComment(7, input)).rejects.toMatchObject({
      name: 'ApiError',
      message: expect.stringContaining('unexpected shape'),
    })
  })
})

describe('getApiBaseUrl', () => {
  it('uses the configured origin and strips trailing slashes', async () => {
    vi.stubEnv('JSONPLACEHOLDER_API_URL', 'http://localhost:4010///')
    fetchMock.mockResolvedValue(jsonResponse(makePost(1)))

    await getPost(1)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://localhost:4010/posts/1')
  })
})
