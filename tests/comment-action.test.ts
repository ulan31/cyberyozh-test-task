import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitComment } from '@/app/posts/[id]/comments/actions'
import {
  INITIAL_COMMENT_ACTION_STATE,
  MAX_SUBMITTED_COMMENTS,
  type CommentActionState,
} from '@/lib/comment-state'
import type { Post, StoredComment } from '@/lib/schemas'

vi.mock('next/cache', () => ({
  cacheLife: vi.fn(),
  cacheTag: vi.fn(),
}))

const fetchMock = vi.fn<typeof fetch>()

const postThree: Post = {
  userId: 1,
  id: 3,
  title: 'Post title 3',
  body: 'Post body 3',
}

function jsonResponse(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function makeForm(values: Partial<Record<'name' | 'email' | 'body' | 'website', string>> = {}) {
  const formData = new FormData()
  formData.set('name', values.name ?? '  Ada Lovelace ')
  formData.set('email', values.email ?? '  ADA@Example.COM ')
  formData.set('body', values.body ?? '  A thoughtful comment.  ')
  if (values.website !== undefined) formData.set('website', values.website)
  return formData
}

function makeStored(overrides: Partial<StoredComment> = {}): StoredComment {
  return {
    postId: 3,
    id: 501,
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    body: 'Previous comment',
    clientKey: 'previous-key',
    createdAt: 1_700_000_000_000,
    ...overrides,
  }
}

function mockUpstream({ postStatus = 200, commentStatus = 201 } = {}) {
  fetchMock.mockImplementation(async (input, init) => {
    const url = String(input)
    if (init?.method === 'POST') {
      if (commentStatus !== 201) return jsonResponse({ error: 'upstream error' }, commentStatus)
      const sent = JSON.parse(String(init.body))
      return jsonResponse(
        { name: sent.name, email: sent.email, body: sent.body, postId: '3', id: 501 },
        201,
      )
    }
    if (url.endsWith('/posts/3')) {
      if (postStatus !== 200) return jsonResponse({}, postStatus)
      return jsonResponse(postThree)
    }
    return jsonResponse({}, 404)
  })
}

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  fetchMock.mockReset()
  vi.stubEnv('JSONPLACEHOLDER_API_URL', '')
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('submitComment Server Function', () => {
  it('validates, checks the post exists and returns a normalised stored comment', async () => {
    mockUpstream()

    const result = await submitComment(3, INITIAL_COMMENT_ACTION_STATE, makeForm())

    expect(result.status).toBe('success')
    expect(result.submitted).toHaveLength(1)
    expect(result.submitted[0]).toMatchObject({
      postId: 3,
      id: 501,
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      body: 'A thoughtful comment.',
    })
    expect(typeof result.submitted[0]?.clientKey).toBe('string')
    expect(result.submitted[0]?.clientKey.length).toBeGreaterThan(8)
    expect(typeof result.submitted[0]?.createdAt).toBe('number')

    // GET post existence check, then POST the comment (with the string postId normalised).
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const postCall = fetchMock.mock.calls.find(([, init]) => init?.method !== 'POST')
    expect(String(postCall?.[0])).toBe('https://jsonplaceholder.typicode.com/posts/3')
  })

  it('prepends new comments and echoes previous valid submissions (newest first)', async () => {
    mockUpstream()
    const previous: CommentActionState = {
      status: 'success',
      submitted: [makeStored({ clientKey: 'older', body: 'Older comment' })],
    }

    const result = await submitComment(3, previous, makeForm({ body: 'Newest comment' }))

    expect(result.status).toBe('success')
    expect(result.submitted.map((comment) => comment.body)).toEqual([
      'Newest comment',
      'Older comment',
    ])
  })

  it('sanitises untrusted previous state: filters foreign posts and caps the list', async () => {
    mockUpstream()
    const previous = {
      status: 'success',
      submitted: [
        makeStored({ postId: 999, clientKey: 'foreign' }),
        ...Array.from({ length: 40 }, (_, index) =>
          makeStored({ clientKey: `key-${index}`, body: `Old ${index}` }),
        ),
        { garbage: true },
      ],
    } as unknown as CommentActionState

    const result = await submitComment(3, previous, makeForm({ body: 'Fresh' }))

    expect(result.status).toBe('success')
    expect(result.submitted).toHaveLength(MAX_SUBMITTED_COMMENTS)
    expect(result.submitted.every((comment) => comment.postId === 3)).toBe(true)
    expect(result.submitted.some((comment) => comment.clientKey === 'foreign')).toBe(false)
    expect(result.submitted[0]?.body).toBe('Fresh')
  })

  it('returns field errors for invalid input without touching the network', async () => {
    const result = await submitComment(
      3,
      INITIAL_COMMENT_ACTION_STATE,
      makeForm({ name: 'A', email: 'nope', body: '' }),
    )

    expect(result.status).toBe('error')
    expect(result.fieldErrors).toEqual({
      name: 'Please enter at least 2 characters.',
      email: 'Please enter a valid email address.',
      body: 'Please write at least 4 characters.',
    })
    expect(result.message).toMatch(/fix the highlighted fields/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('gives bots a silent fake success when the honeypot is filled', async () => {
    const result = await submitComment(
      3,
      INITIAL_COMMENT_ACTION_STATE,
      makeForm({ website: 'https://spam.example' }),
    )

    expect(result).toMatchObject({ status: 'success', silent: true, submitted: [] })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rejects an invalid post id before calling the API', async () => {
    const result = await submitComment(0, INITIAL_COMMENT_ACTION_STATE, makeForm())

    expect(result).toMatchObject({ status: 'error', message: 'This post does not exist.' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('returns a clear error when the post does not exist', async () => {
    mockUpstream({ postStatus: 404 })

    const result = await submitComment(3, INITIAL_COMMENT_ACTION_STATE, makeForm())

    expect(result).toMatchObject({ status: 'error', message: 'Post #3 was not found.' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns a friendly error and keeps previous comments when the upstream POST fails', async () => {
    mockUpstream({ commentStatus: 500 })
    const previous: CommentActionState = {
      status: 'success',
      submitted: [makeStored()],
    }

    const result = await submitComment(3, previous, makeForm())

    expect(result).toMatchObject({
      status: 'error',
      message: "We couldn't publish your comment right now. Please try again.",
    })
    expect(result.submitted).toEqual(previous.submitted)
    // GET post + two POST attempts (the API retry policy).
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('recovers when the first upstream POST attempt fails transiently', async () => {
    let postAttempts = 0
    fetchMock.mockImplementation(async (input, init) => {
      if (init?.method === 'POST') {
        postAttempts += 1
        if (postAttempts === 1) return jsonResponse({ error: 'temporary' }, 503)
        const sent = JSON.parse(String(init.body))
        return jsonResponse(
          { name: sent.name, email: sent.email, body: sent.body, postId: '3', id: 501 },
          201,
        )
      }
      return jsonResponse(postThree)
    })

    const result = await submitComment(3, INITIAL_COMMENT_ACTION_STATE, makeForm())

    expect(result.status).toBe('success')
    expect(postAttempts).toBe(2)
  })
})
