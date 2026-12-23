import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cacheLife, cacheTag } from 'next/cache'
import { getComments, getFeedPage, getPost, getPostsCatalog } from '@/lib/queries'
import { POSTS_PER_PAGE } from '@/lib/routes'
import type { Comment, Post } from '@/lib/schemas'

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}))

const cacheLifeMock = vi.mocked(cacheLife)
const cacheTagMock = vi.mocked(cacheTag)
const fetchMock = vi.fn<typeof fetch>()

const allPosts: Post[] = Array.from({ length: 100 }, (_, index) => ({
  userId: (index % 10) + 1,
  id: index + 1,
  title: `Post title ${index + 1}`,
  body: `Post body ${index + 1}`,
}))

const comments: Comment[] = [
  { postId: 5, id: 21, name: 'A', email: 'a@example.com', body: 'First' },
  { postId: 5, id: 22, name: 'B', email: 'b@example.com', body: 'Second' },
]

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  vi.stubEnv('JSONPLACEHOLDER_API_URL', '')
  cacheLifeMock.mockReset()
  cacheTagMock.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('cached query layer (Cache Components)', () => {
  it('fetches the catalogue once with the days profile and posts tag', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    const posts = await getPostsCatalog()

    expect(posts).toHaveLength(100)
    expect(cacheLifeMock).toHaveBeenCalledWith('days')
    expect(cacheTagMock).toHaveBeenCalledWith('posts')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('builds a feed page from the catalogue with page-specific tags', async () => {
    fetchMock.mockResolvedValue(jsonResponse(allPosts))

    const second = await getFeedPage(2)

    expect(cacheLifeMock).toHaveBeenCalledWith('days')
    expect(cacheTagMock).toHaveBeenCalledWith('posts', 'posts-page-2')
    expect(cacheTagMock).toHaveBeenCalledWith('posts')

    expect(second.posts).toHaveLength(POSTS_PER_PAGE)
    expect(second.posts[0]?.id).toBe(13)
    expect(second).toMatchObject({
      page: 2,
      total: 100,
      totalPages: 9,
      hasMore: true,
    })
  })

  it('returns the short last page and clamps nothing beyond the real total itself', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(allPosts))

    const last = await getFeedPage(9)
    expect(last.posts.map((post) => post.id)).toEqual([97, 98, 99, 100])
    expect(last.hasMore).toBe(false)

    const beyond = await getFeedPage(10)
    expect(beyond.posts).toEqual([])
    expect(beyond.hasMore).toBe(false)
  })

  it('normalises invalid page numbers to page 1', async () => {
    fetchMock.mockImplementation(async () => jsonResponse(allPosts))

    expect((await getFeedPage(0)).page).toBe(1)
    expect((await getFeedPage(-5)).page).toBe(1)
    expect((await getFeedPage(Number.NaN)).page).toBe(1)
  })

  it('caches a single post with post-specific tags and returns null for 404', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(allPosts[4]))
    const post = await getPost(5)

    expect(post).toEqual(allPosts[4])
    expect(cacheLifeMock).toHaveBeenCalledWith('days')
    expect(cacheTagMock).toHaveBeenCalledWith('posts', 'post-5')

    fetchMock.mockResolvedValueOnce(jsonResponse({}, 404))
    await expect(getPost(999)).resolves.toBeNull()
  })

  it('caches comments with comments-specific tags', async () => {
    fetchMock.mockResolvedValue(jsonResponse(comments))

    const result = await getComments(5)

    expect(result).toEqual(comments)
    expect(cacheLifeMock).toHaveBeenCalledWith('days')
    expect(cacheTagMock).toHaveBeenCalledWith('comments', 'comments-5')
  })
})
