'use client'

import { useSyncExternalStore } from 'react'
import { MAX_SUBMITTED_COMMENTS } from '@/lib/comment-state'
import { storedCommentListSchema, type StoredComment } from '@/lib/schemas'

/*
 * External store for comments submitted in this browser.
 *
 * JSONPlaceholder doesn't persist POSTed comments, so they live in action
 * state while the page is mounted AND in localStorage so reloads, navigation
 * and other tabs keep them. `useSyncExternalStore` with a stable server
 * snapshot (`EMPTY`) avoids hydration mismatches: the server renders only the
 * API comments, the client re-renders with stored ones after hydration.
 *
 * Snapshots are cached by the raw storage string, so `getSnapshot` returns the
 * same array instance while storage is unchanged (as React requires) and
 * picks up changes written by other tabs through the `storage` event.
 */

const EMPTY: StoredComment[] = []
const KEY_PREFIX = 'placeholder:comments:v1:'
const storageKey = (postId: number) => `${KEY_PREFIX}${postId}`

const listeners = new Map<number, Set<() => void>>()
const snapshots = new Map<number, { raw: string | null; value: StoredComment[] }>()

function readRaw(postId: number): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(storageKey(postId))
  } catch {
    return null
  }
}

function parse(raw: string | null): StoredComment[] {
  if (!raw) return EMPTY
  try {
    const parsed = storedCommentListSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data.slice(0, MAX_SUBMITTED_COMMENTS) : EMPTY
  } catch {
    return EMPTY
  }
}

function getSnapshot(postId: number): StoredComment[] {
  if (typeof window === 'undefined') return EMPTY

  const raw = readRaw(postId)
  const cached = snapshots.get(postId)
  if (cached && cached.raw === raw) return cached.value

  const value = parse(raw)
  snapshots.set(postId, { raw, value })
  return value
}

function notify(postId: number): void {
  for (const listener of listeners.get(postId) ?? []) listener()
}

/** Add newly published comments to the browser store (newest first, deduplicated, capped). */
export function mergeStoredComments(postId: number, incoming: StoredComment[]): void {
  if (typeof window === 'undefined' || incoming.length === 0) return

  const current = getSnapshot(postId)
  const known = new Set(current.map((comment) => comment.clientKey))
  const fresh = incoming.filter((comment) => !known.has(comment.clientKey))
  if (fresh.length === 0) return

  const merged = [...fresh, ...current].slice(0, MAX_SUBMITTED_COMMENTS)

  try {
    window.localStorage.setItem(storageKey(postId), JSON.stringify(merged))
  } catch {
    // Storage can be unavailable (private mode, quota): keep the in-memory snapshot.
  }
  snapshots.set(postId, { raw: readRaw(postId), value: merged })
  notify(postId)
}

function subscribe(postId: number, onChange: () => void): () => void {
  let set = listeners.get(postId)
  if (!set) {
    set = new Set()
    listeners.set(postId, set)
  }
  set.add(onChange)

  const onStorage = (event: StorageEvent) => {
    // key === null means another tab called localStorage.clear().
    if (event.key === null || event.key === storageKey(postId)) onChange()
  }
  window.addEventListener('storage', onStorage)

  return () => {
    set.delete(onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/** Comments stored in this browser for a post, safe for SSR/hydration and synced across tabs. */
export function useStoredComments(postId: number): StoredComment[] {
  return useSyncExternalStore(
    (onChange) => subscribe(postId, onChange),
    () => getSnapshot(postId),
    () => EMPTY,
  )
}

/** Test helper: clear in-memory snapshots and listeners between test cases. */
export function resetCommentStore(): void {
  snapshots.clear()
  listeners.clear()
}
