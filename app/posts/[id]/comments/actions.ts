'use server'

import { z } from 'zod'
import { createComment } from '@/lib/api'
import {
  MAX_SUBMITTED_COMMENTS,
  type CommentActionState,
} from '@/lib/comment-state'
import { getPost } from '@/lib/queries'
import { storedCommentSchema, type StoredComment } from '@/lib/schemas'
import { validateCommentForm } from '@/lib/validation'

function text(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : ''
}

/**
 * Server Function behind the comment form (used with `useActionState`).
 *
 * Everything that reaches a Server Function is untrusted input — including the
 * bound `postId` and the previous state echoed back through `useActionState`:
 * the previous list is re-validated with Zod, filtered to this post and capped,
 * so a crafted request cannot make the server echo arbitrary or unbounded data.
 * Next.js additionally rejects cross-origin Server Action calls by comparing
 * Origin with Host.
 */
export async function submitComment(
  postId: number,
  previous: CommentActionState,
  formData: FormData,
): Promise<CommentActionState> {
  const rawPrevious: unknown[] = Array.isArray(previous?.submitted) ? previous.submitted : []
  const previousSubmitted: StoredComment[] = rawPrevious
    .flatMap((item) => {
      const parsed = storedCommentSchema.safeParse(item)
      return parsed.success && parsed.data.postId === postId ? [parsed.data] : []
    })
    .slice(0, MAX_SUBMITTED_COMMENTS - 1)

  // Honeypot: invisible to people and assistive tech; bots that fill it get a
  // plausible success without touching the upstream API.
  if (text(formData.get('website')) !== '') {
    return {
      status: 'success',
      message: 'Comment published.',
      submitted: previousSubmitted,
      silent: true,
    }
  }

  const id = z.number().int().positive().safeParse(postId)
  if (!id.success) {
    return {
      status: 'error',
      message: 'This post does not exist.',
      submitted: previousSubmitted,
    }
  }

  const validation = validateCommentForm({
    name: text(formData.get('name')),
    email: text(formData.get('email')),
    body: text(formData.get('body')),
  })
  if (!validation.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields and try again.',
      fieldErrors: validation.errors,
      submitted: previousSubmitted,
    }
  }

  try {
    const post = await getPost(id.data)
    if (!post) {
      return {
        status: 'error',
        message: `Post #${id.data} was not found.`,
        submitted: previousSubmitted,
      }
    }

    const created = await createComment(id.data, validation.data)
    const stored: StoredComment = {
      ...created,
      // JSONPlaceholder answers id 501 for every new comment: keep our own key.
      clientKey: crypto.randomUUID(),
      createdAt: Date.now(),
    }

    return {
      status: 'success',
      message: 'Comment published.',
      submitted: [stored, ...previousSubmitted].slice(0, MAX_SUBMITTED_COMMENTS),
    }
  } catch (error) {
    console.error(`[submitComment] upstream failure for post ${id.data}`, error)
    return {
      status: 'error',
      message: "We couldn't publish your comment right now. Please try again.",
      submitted: previousSubmitted,
    }
  }
}
