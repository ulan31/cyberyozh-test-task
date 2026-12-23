'use client'

import {
  useActionState,
  useEffect,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
} from 'react'
import { useFormStatus } from 'react-dom'
import {
  CircleAlert,
  CircleCheck,
  Info,
  LoaderCircle,
  MessageSquare,
  Send,
} from 'lucide-react'
import { submitComment } from '@/app/posts/[id]/comments/actions'
import { Avatar } from '@/components/avatar'
import {
  INITIAL_COMMENT_ACTION_STATE,
  type CommentActionState,
} from '@/lib/comment-state'
import { mergeStoredComments, useStoredComments } from '@/lib/comment-store'
import type { Comment } from '@/lib/schemas'
import { cn } from '@/lib/utils'
import {
  COMMENT_MAX_LENGTH,
  EMAIL_MAX_LENGTH,
  EMPTY_COMMENT_FORM,
  NAME_MAX_LENGTH,
  validateCommentForm,
  type CommentFormErrors,
  type CommentFormField,
  type CommentFormValues,
} from '@/lib/validation'

interface CommentsSectionProps {
  postId: number
  initialComments: Comment[]
}

type DisplayComment = Comment & {
  clientKey?: string
  createdAt?: number
  pending?: boolean
}

type FormNotice = { kind: 'success' | 'error'; message: string }

const FIELD_ORDER: CommentFormField[] = ['name', 'email', 'body']

const INPUT_CLASSES =
  'w-full rounded-xl border border-cream/15 bg-cream/[0.06] px-4 py-3 text-[0.95rem] text-cream placeholder:text-cream/35 transition focus:border-accent focus:bg-cream/[0.09] focus:outline-none focus:ring-2 focus:ring-accent/40 aria-[invalid=true]:border-[#ff9c7a]'

const LABEL_CLASSES = 'mb-1.5 block font-mono text-[10px] uppercase tracking-[0.18em] text-cream/60'

const subscribeNever = () => () => {}

/** False during SSR and hydration, true afterwards — lets SSR keep a no-JS-safe button disabled. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeNever,
    () => true,
    () => false,
  )
}

export function CommentsSection({ postId, initialComments }: CommentsSectionProps) {
  const baseId = useId()
  const storedComments = useStoredComments(postId)
  const [values, setValues] = useState<CommentFormValues>(EMPTY_COMMENT_FORM)
  const [errors, setErrors] = useState<CommentFormErrors>({})
  const [notice, setNotice] = useState<FormNotice | null>(null)
  const [pendingValues, setPendingValues] = useState<CommentFormValues | null>(null)

  /*
   * Server Function + `useActionState`. The client wrapper adds an optimistic
   * "Sending…" preview before awaiting the Server Action and reconciles it
   * afterwards: on success the real comment replaces the preview; on failure
   * the preview disappears, the draft stays in the controlled fields and an
   * error alert is shown.
   */
  const [state, formAction] = useActionState(
    async (previous: CommentActionState, formData: FormData): Promise<CommentActionState> => {
      let result: CommentActionState
      try {
        result = await submitComment(postId, previous, formData)
      } catch {
        // The Server Action request itself failed (network/offline): roll back
        // the optimistic preview and keep the draft in the controlled fields.
        const message = "We couldn't publish your comment. Check your connection and try again."
        setPendingValues(null)
        setNotice({ kind: 'error', message })
        return { ...previous, status: 'error', message }
      }

      setPendingValues(null)
      if (result.status === 'success') {
        setErrors({})
        setValues((current) => ({ ...current, body: '' }))
        setNotice({
          kind: 'success',
          message: result.silent
            ? 'Comment published.'
            : "Comment posted — it's now at the top of the list.",
        })
      } else {
        if (result.fieldErrors) setErrors(result.fieldErrors)
        setNotice({
          kind: 'error',
          message: result.message ?? "We couldn't publish your comment. Please try again.",
        })
      }

      return result
    },
    INITIAL_COMMENT_ACTION_STATE,
  )

  // Persist comments published in this page visit to the tab store. Writing to
  // an external store (sessionStorage) is a legitimate effect; no setState here.
  useEffect(() => {
    if (state.status === 'success' && !state.silent && state.submitted.length > 0) {
      mergeStoredComments(postId, state.submitted)
    }
  }, [postId, state.status, state.silent, state.submitted])

  const extraComments = useMemo<DisplayComment[]>(() => {
    const merged: DisplayComment[] = []
    const seen = new Set<string>()

    // Action state and the sessionStorage store overlap after a reload or a
    // second submission; deduplicate by clientKey and keep newest first.
    for (const comment of [...state.submitted, ...storedComments]) {
      if (seen.has(comment.clientKey)) continue
      seen.add(comment.clientKey)
      merged.push(comment)
    }

    return merged
  }, [state.submitted, storedComments])

  const entries = useMemo<DisplayComment[]>(() => {
    const pending: DisplayComment[] = pendingValues
      ? [
          {
            postId,
            id: 0,
            name: pendingValues.name,
            email: pendingValues.email,
            body: pendingValues.body,
            pending: true,
          },
        ]
      : []

    return [...pending, ...extraComments, ...initialComments]
  }, [pendingValues, extraComments, initialComments, postId])

  const nameId = `${baseId}-name`
  const emailId = `${baseId}-email`
  const bodyId = `${baseId}-body`
  const websiteId = `${baseId}-website`
  const nameErrorId = `${baseId}-name-error`
  const emailErrorId = `${baseId}-email-error`
  const bodyErrorId = `${baseId}-body-error`

  function handleFieldChange(field: CommentFormField) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target
      setValues((current) => ({ ...current, [field]: value }))
      if (errors[field]) {
        setErrors((current) => ({ ...current, [field]: undefined }))
      }
      if (notice) setNotice(null)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget
    const validation = validateCommentForm(values)

    if (validation.success) {
      if (Object.keys(errors).length > 0) setErrors({})
      setNotice(null)
      // Urgent state update: shows the optimistic "Sending…" preview right away.
      setPendingValues(validation.data)
      return
    }

    // Invalid forms never reach the Server Action.
    event.preventDefault()
    setErrors(validation.errors)
    setNotice(null)

    const firstInvalid = FIELD_ORDER.find((field) => Boolean(validation.errors[field]))
    if (firstInvalid) {
      const element = form.elements.namedItem(firstInvalid)
      if (element instanceof HTMLElement) element.focus()
    }
  }

  const commentCountLabel = `${entries.length} ${entries.length === 1 ? 'comment' : 'comments'}`

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_390px] lg:items-start">
      <div className="scroll-mt-24">
        <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
          <h2 className="font-serif text-3xl leading-none">Responses</h2>
          <p
            className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted"
            aria-live="polite"
          >
            {commentCountLabel}
          </p>
        </div>

        {entries.length === 0 ? (
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-line-strong bg-surface/60 px-6 py-14 text-center">
            <MessageSquare className="h-6 w-6 text-muted" aria-hidden="true" />
            <p className="mt-3 font-serif text-2xl">No comments yet</p>
            <p className="mt-1 max-w-xs text-sm leading-relaxed text-muted">
              Be the first to start the conversation — use the form to add your thoughts.
            </p>
          </div>
        ) : (
          <ul className="mt-5 space-y-4">
            {entries.map((comment) => {
              const isPending = Boolean(comment.pending)
              const isLocal = Boolean(comment.clientKey)

              return (
                <li
                  key={isPending ? 'pending' : (comment.clientKey ?? String(comment.id))}
                  aria-busy={isPending || undefined}
                  className={cn(
                    'rounded-2xl border bg-surface p-5 transition sm:p-6',
                    isPending
                      ? 'animate-pop border-accent/30 opacity-80'
                      : isLocal
                        ? 'animate-pop border-accent/40 shadow-[0_18px_36px_-30px_rgba(194,65,12,0.6)]'
                        : 'border-line',
                  )}
                >
                  <div className="flex items-start gap-4">
                    <Avatar name={comment.name} email={comment.email} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <p className="text-[0.95rem] font-semibold leading-tight text-ink">
                          {comment.name}
                        </p>
                        {isPending ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent-solid px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-white">
                            <LoaderCircle className="h-3 w-3 animate-spin" aria-hidden="true" />
                            Sending…
                          </span>
                        ) : isLocal ? (
                          <span className="inline-flex items-center rounded-full bg-accent-solid px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-white">
                            You
                          </span>
                        ) : null}
                        {!isPending ? (
                          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted">
                            #{comment.id}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">{comment.email}</p>
                      <p className="mt-3 whitespace-pre-line text-[0.97rem] leading-relaxed text-ink-soft">
                        {comment.body}
                      </p>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </div>

      <aside className="lg:sticky lg:top-24">
        <form
          noValidate
          action={formAction}
          onSubmit={handleSubmit}
          aria-labelledby="comment-form-heading"
          className="relative rounded-[1.75rem] bg-night p-6 text-cream shadow-[0_30px_60px_-42px_rgba(24,22,20,0.85)] sm:p-7"
        >
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cream/50">
            Add to the thread
          </p>
          <h2 id="comment-form-heading" className="mt-2 font-serif text-3xl leading-tight">
            Leave a comment
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-cream/65">
            Your name and email are shown next to your comment.
          </p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor={nameId} className={LABEL_CLASSES}>
                Name
              </label>
              <input
                id={nameId}
                name="name"
                type="text"
                autoComplete="name"
                maxLength={NAME_MAX_LENGTH}
                placeholder="Ada Lovelace"
                value={values.name}
                onChange={handleFieldChange('name')}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? nameErrorId : undefined}
                className={INPUT_CLASSES}
              />
              {errors.name ? (
                <p id={nameErrorId} className="mt-1.5 flex items-center gap-1.5 text-xs text-[#ffb199]">
                  <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {errors.name}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor={emailId} className={LABEL_CLASSES}>
                Email
              </label>
              <input
                id={emailId}
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                maxLength={EMAIL_MAX_LENGTH}
                placeholder="ada@example.com"
                value={values.email}
                onChange={handleFieldChange('email')}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? emailErrorId : undefined}
                className={INPUT_CLASSES}
              />
              {errors.email ? (
                <p id={emailErrorId} className="mt-1.5 flex items-center gap-1.5 text-xs text-[#ffb199]">
                  <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div>
              <div className="mb-1.5 flex items-baseline justify-between gap-4">
                <label htmlFor={bodyId} className={cn(LABEL_CLASSES, 'mb-0')}>
                  Comment
                </label>
                <span
                  className={cn(
                    'font-mono text-[10px] tabular-nums text-cream/60',
                    values.body.length > COMMENT_MAX_LENGTH * 0.9 && 'text-[#ffb199]',
                  )}
                  aria-hidden="true"
                >
                  {values.body.length}/{COMMENT_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id={bodyId}
                name="body"
                rows={4}
                maxLength={COMMENT_MAX_LENGTH}
                placeholder="Share your thoughts…"
                value={values.body}
                onChange={handleFieldChange('body')}
                aria-invalid={Boolean(errors.body)}
                aria-describedby={errors.body ? bodyErrorId : undefined}
                className={cn(INPUT_CLASSES, 'min-h-28 resize-y')}
              />
              {errors.body ? (
                <p id={bodyErrorId} className="mt-1.5 flex items-center gap-1.5 text-xs text-[#ffb199]">
                  <CircleAlert className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {errors.body}
                </p>
              ) : null}
            </div>
          </div>

          {/* Honeypot: hidden from people and assistive tech, tempting for naive bots. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
            <label htmlFor={websiteId}>Website</label>
            <input id={websiteId} name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>

          <SubmitButton />

          {notice?.kind === 'success' ? (
            <p
              role="status"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#8fd0aa]/30 bg-[#8fd0aa]/10 px-3.5 py-3 text-sm leading-relaxed text-[#d5ecdc]"
            >
              <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#8fd0aa]" aria-hidden="true" />
              {notice.message}
            </p>
          ) : null}

          {notice?.kind === 'error' ? (
            <p
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-[#ff9c7a]/35 bg-[#ff9c7a]/10 px-3.5 py-3 text-sm leading-relaxed text-[#ffc7b3]"
            >
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {notice.message}
            </p>
          ) : null}

          <noscript>
            <p className="mt-4 rounded-xl border border-cream/15 bg-cream/[0.06] px-3.5 py-3 text-xs leading-relaxed text-cream/70">
              Posting a comment needs JavaScript. Reading the discussion works without it.
            </p>
          </noscript>

          <p className="mt-5 flex items-start gap-2 border-t border-cream/10 pt-4 text-xs leading-relaxed text-cream/60">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            JSONPlaceholder accepts the POST but doesn&apos;t persist it. New comments are saved in this
            browser only.
          </p>
        </form>
      </aside>
    </div>
  )
}

/**
 * Submit button driven by `useFormStatus` (pending state) and kept disabled
 * until hydrated: the comments page is static and JSONPlaceholder doesn't store
 * writes, so a plain no-JS form post could not show the new comment anyway.
 */
function SubmitButton() {
  const { pending } = useFormStatus()
  const hydrated = useHydrated()
  const disabled = pending || !hydrated

  return (
    <button
      type="submit"
      disabled={disabled}
      aria-busy={pending}
      className="group mt-5 inline-flex w-full items-center justify-center gap-2.5 rounded-full bg-accent-solid px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-accent-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-night disabled:cursor-wait disabled:opacity-70"
    >
      {pending ? (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          Posting comment…
        </>
      ) : (
        <>
          <Send
            className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
          Post comment
        </>
      )}
    </button>
  )
}
