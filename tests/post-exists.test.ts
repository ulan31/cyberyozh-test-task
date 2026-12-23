import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { postExists, resetPostExists } from '@/lib/post-exists'

const fetchMock = vi.fn<typeof fetch>()

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const posts = Array.from({ length: 100 }, (_, index) => ({ id: index + 1 }))

beforeEach(() => {
  resetPostExists()
  fetchMock.mockReset()
  vi.stubEnv('JSONPLACEHOLDER_API_URL', '')
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('postExists (Proxy existence guard)', () => {
  it('loads the id set once and answers from memory for the TTL', async () => {
    fetchMock.mockResolvedValue(jsonResponse(posts))
    let now = 1_000_000
    const deps = { fetchImpl: fetchMock, now: () => now }

    await expect(postExists(1, deps)).resolves.toBe(true)
    await expect(postExists(100, deps)).resolves.toBe(true)
    await expect(postExists(999, deps)).resolves.toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    now += 60 * 60 * 1000 - 1
    await expect(postExists(999, deps)).resolves.toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    now += 2
    await expect(postExists(1, deps)).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('serves a stale set while refreshing after the TTL', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(posts))
    let now = 0
    const deps = { fetchImpl: fetchMock, now: () => now }
    await postExists(1, deps)

    let resolveRefresh: ((response: Response) => void) | undefined
    fetchMock.mockImplementationOnce(
      () =>
        new Promise<Response>((resolve) => {
          resolveRefresh = resolve
        }),
    )
    now += 60 * 60 * 1000 + 1

    // Stale ids answer immediately without waiting for the slow refresh.
    await expect(postExists(5, deps)).resolves.toBe(true)
    await expect(postExists(999, deps)).resolves.toBe(false)

    resolveRefresh?.(jsonResponse([...posts, { id: 101 }]))
    await Promise.resolve()
  })

  it('shares one in-flight refresh between concurrent callers', async () => {
    let resolveFetch: ((response: Response) => void) | undefined
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          resolveFetch = resolve
        }),
    )
    const deps = { fetchImpl: fetchMock, now: () => 0 }

    const first = postExists(1, deps)
    const second = postExists(2, deps)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    resolveFetch?.(jsonResponse(posts))
    await expect(first).resolves.toBe(true)
    await expect(second).resolves.toBe(true)
  })

  it('fails open and backs off for 30 seconds when the API is unavailable', async () => {
    fetchMock.mockRejectedValue(new TypeError('network down'))
    let now = 0
    const deps = { fetchImpl: fetchMock, now: () => now }

    // No id set yet: fail open so the page's own 404/error handling answers.
    await expect(postExists(999, deps)).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    now += 10_000
    await expect(postExists(1, deps)).resolves.toBe(true)
    expect(fetchMock).toHaveBeenCalledTimes(1)

    now += 21_000
    fetchMock.mockResolvedValueOnce(jsonResponse(posts))
    await expect(postExists(1, deps)).resolves.toBe(true)
    await expect(postExists(999, deps)).resolves.toBe(false)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it.each([
    jsonResponse(posts, 500),
    jsonResponse({ not: 'an array' }),
    jsonResponse([]),
    jsonResponse([{ id: '1' }, { nope: true }]),
  ])('treats an unexpected response as a failed refresh (case %#)', async (response) => {
    fetchMock.mockResolvedValue(response)
    const deps = { fetchImpl: fetchMock, now: () => 0 }

    await expect(postExists(1, deps)).resolves.toBe(true)
    await expect(postExists(999, deps)).resolves.toBe(true)
  })

  it('uses the configured API origin', async () => {
    vi.stubEnv('JSONPLACEHOLDER_API_URL', 'http://127.0.0.1:4010/')
    fetchMock.mockResolvedValue(jsonResponse(posts))

    await postExists(1, { fetchImpl: fetchMock, now: () => 0 })

    expect(fetchMock.mock.calls[0]?.[0]).toBe('http://127.0.0.1:4010/posts')
  })
})
