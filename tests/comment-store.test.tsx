// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MAX_SUBMITTED_COMMENTS } from '@/lib/comment-state'
import { mergeStoredComments, resetCommentStore, useStoredComments } from '@/lib/comment-store'
import type { StoredComment } from '@/lib/schemas'

function makeStored(overrides: Partial<StoredComment> = {}): StoredComment {
  return {
    postId: 5,
    id: 501,
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    body: 'A stored comment',
    clientKey: 'key-1',
    createdAt: 1_700_000_000_000,
    ...overrides,
  }
}

const KEY = 'placeholder:comments:v1:5'

beforeEach(() => {
  window.localStorage.clear()
  resetCommentStore()
})

afterEach(() => {
  resetCommentStore()
})

describe('comment-store (localStorage + cross-tab sync)', () => {
  it('persists merged comments newest first, deduplicated by clientKey', () => {
    const { result } = renderHook(() => useStoredComments(5))
    expect(result.current).toEqual([])

    act(() => {
      mergeStoredComments(5, [makeStored({ clientKey: 'key-1', body: 'First' })])
    })
    expect(result.current.map((comment) => comment.body)).toEqual(['First'])

    act(() => {
      mergeStoredComments(5, [
        makeStored({ clientKey: 'key-2', body: 'Second' }),
        makeStored({ clientKey: 'key-1', body: 'First duplicate' }),
      ])
    })
    expect(result.current.map((comment) => comment.body)).toEqual(['Second', 'First'])

    const persisted = JSON.parse(window.localStorage.getItem(KEY) ?? '[]')
    expect(persisted).toHaveLength(2)
    expect(persisted[0]).toMatchObject({ clientKey: 'key-2', body: 'Second' })
  })

  it('caps the stored list at MAX_SUBMITTED_COMMENTS', () => {
    const { result } = renderHook(() => useStoredComments(5))
    // Incoming batches are newest-first (as returned by the Server Function).
    const many = Array.from({ length: MAX_SUBMITTED_COMMENTS + 5 }, (_, index) =>
      makeStored({ clientKey: `key-${index}`, body: `Comment ${index}` }),
    ).reverse()

    act(() => {
      mergeStoredComments(5, many)
    })

    expect(result.current).toHaveLength(MAX_SUBMITTED_COMMENTS)
    expect(result.current[0]?.body).toBe(`Comment ${MAX_SUBMITTED_COMMENTS + 4}`)
    expect(result.current.at(-1)?.body).toBe('Comment 5')
  })

  it('picks up comments written by another tab through the storage event', () => {
    const { result } = renderHook(() => useStoredComments(5))
    expect(result.current).toEqual([])

    // Simulate another tab writing to localStorage and the browser firing `storage`.
    const fromOtherTab = [makeStored({ clientKey: 'other-tab', body: 'From another tab' })]
    window.localStorage.setItem(KEY, JSON.stringify(fromOtherTab))

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: KEY, newValue: JSON.stringify(fromOtherTab) }),
      )
    })

    expect(result.current.map((comment) => comment.body)).toEqual(['From another tab'])
  })

  it('ignores storage events for other keys and clears on localStorage.clear()', () => {
    const { result } = renderHook(() => useStoredComments(5))
    act(() => {
      mergeStoredComments(5, [makeStored({ clientKey: 'key-1', body: 'Mine' })])
    })
    expect(result.current).toHaveLength(1)

    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'something-else' }))
    })
    expect(result.current).toHaveLength(1)

    window.localStorage.clear()
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null }))
    })
    expect(result.current).toEqual([])
  })

  it('ignores malformed or wrongly shaped storage data', () => {
    window.localStorage.setItem(KEY, '{not json')
    const { result } = renderHook(() => useStoredComments(5))
    expect(result.current).toEqual([])

    resetCommentStore()
    window.localStorage.setItem(KEY, JSON.stringify([{ nope: true }]))
    const second = renderHook(() => useStoredComments(5))
    expect(second.result.current).toEqual([])
  })
})
