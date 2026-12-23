import type { StoredComment } from '@/lib/schemas'
import type { CommentFormErrors } from '@/lib/validation'

/** Serialisable state returned by the `submitComment` Server Function. */
export interface CommentActionState {
  status: 'idle' | 'success' | 'error'
  message?: string
  fieldErrors?: CommentFormErrors
  /** Comments published during this page visit, newest first (validated on the server). */
  submitted: StoredComment[]
  /** True when the honeypot was triggered: a fake success with no side effects. */
  silent?: boolean
}

export const INITIAL_COMMENT_ACTION_STATE: CommentActionState = {
  status: 'idle',
  submitted: [],
}

/** Upper bound for comments echoed back through action state / sessionStorage. */
export const MAX_SUBMITTED_COMMENTS = 20
