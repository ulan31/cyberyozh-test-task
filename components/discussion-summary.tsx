'use client'

import { AvatarStack } from '@/components/avatar'
import { useStoredComments } from '@/lib/comment-store'
import type { Comment } from '@/lib/schemas'

interface DiscussionSummaryProps {
  postId: number
  initialComments: Comment[]
}

/**
 * Live discussion summary on the post page: comments published in this browser
 * (action state + localStorage, synced across tabs) are counted and shown next
 * to the API comments. Server snapshot is empty, so hydration stays clean.
 */
export function DiscussionSummary({ postId, initialComments }: DiscussionSummaryProps) {
  const stored = useStoredComments(postId)
  const total = initialComments.length + stored.length
  const people = [...stored, ...initialComments]
  const responseLabel = total === 1 ? '1 response' : `${total} responses`

  return (
    <>
      <h2 id="comments-cta-heading" className="mt-2 font-serif text-3xl leading-tight sm:text-4xl">
        {total > 0 ? `${responseLabel} so far` : 'No responses yet'}
      </h2>
      <div className="mt-4 flex items-center gap-3">
        {total > 0 ? <AvatarStack people={people} /> : null}
        <p className="text-sm leading-relaxed text-cream/65">
          {total > 0
            ? 'Add your perspective to the thread.'
            : 'Be the first reader to leave a comment.'}
        </p>
      </div>
    </>
  )
}
