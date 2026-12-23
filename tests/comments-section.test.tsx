// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { submitComment } from '@/app/posts/[id]/comments/actions'
import { CommentsSection } from '@/components/comments-section'
import {
  INITIAL_COMMENT_ACTION_STATE,
  type CommentActionState,
} from '@/lib/comment-state'
import { resetCommentStore } from '@/lib/comment-store'
import type { Comment, StoredComment } from '@/lib/schemas'

vi.mock('@/app/posts/[id]/comments/actions', () => ({
  submitComment: vi.fn(),
}))

const submitCommentMock = vi.mocked(submitComment)

const initialComments: Comment[] = [
  {
    postId: 3,
    id: 201,
    name: 'Eliseo Gardner',
    email: 'eliseo@gardner.biz',
    body: 'First existing comment.',
  },
  {
    postId: 3,
    id: 202,
    name: 'Jayne Kuhic',
    email: 'jayne@kuhic.net',
    body: 'Second existing comment.',
  },
]

function makeStored(overrides: Partial<StoredComment> = {}): StoredComment {
  return {
    postId: 3,
    id: 501,
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    body: 'Fresh insight from the test.',
    clientKey: 'key-1',
    createdAt: 1_700_000_000_000,
    ...overrides,
  }
}

function successState(submitted: StoredComment[], silent = false): CommentActionState {
  return { status: 'success', message: 'Comment published.', submitted, silent }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  window.localStorage.clear()
  resetCommentStore()
  submitCommentMock.mockReset()
})

afterEach(() => {
  vi.restoreAllMocks()
})

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ADA@example.com')
  await user.type(screen.getByLabelText('Comment'), 'Fresh insight from the test.')
}

describe('CommentsSection', () => {
  it('renders existing comments and the live count', () => {
    render(<CommentsSection postId={3} initialComments={initialComments} />)

    expect(screen.getByText('2 comments')).toBeInTheDocument()
    expect(screen.getByText('Eliseo Gardner')).toBeInTheDocument()
    expect(screen.getByText('Second existing comment.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('shows an empty state when there are no comments', () => {
    render(<CommentsSection postId={3} initialComments={[]} />)

    expect(screen.getByText('0 comments')).toBeInTheDocument()
    expect(screen.getByText('No comments yet')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
  })

  it('validates fields on the client, focuses the first invalid field and skips the Server Action', async () => {
    const user = userEvent.setup()
    render(<CommentsSection postId={3} initialComments={initialComments} />)

    await user.click(screen.getByRole('button', { name: /post comment/i }))

    expect(screen.getByText('Please enter at least 2 characters.')).toBeInTheDocument()
    expect(screen.getByText('Email is required.')).toBeInTheDocument()
    expect(screen.getByText('Please write at least 4 characters.')).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(submitCommentMock).not.toHaveBeenCalled()
  })

  it('rejects an invalid email and clears the error on change', async () => {
    const user = userEvent.setup()
    render(<CommentsSection postId={3} initialComments={initialComments} />)

    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.type(screen.getByLabelText('Comment'), 'A valid comment body')
    await user.click(screen.getByRole('button', { name: /post comment/i }))

    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument()
    expect(submitCommentMock).not.toHaveBeenCalled()

    await user.clear(screen.getByLabelText('Email'))
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')

    expect(screen.queryByText('Please enter a valid email address.')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'false')
  })

  it('shows an optimistic "Sending…" preview, then reconciles the published comment', async () => {
    const user = userEvent.setup()
    const gate = deferred<CommentActionState>()
    submitCommentMock.mockReturnValue(gate.promise)

    render(<CommentsSection postId={3} initialComments={initialComments} />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /post comment/i }))

    // Optimistic phase: the comment is in the list and the button is busy.
    const pendingItem = await screen.findByText(/Sending/)
    expect(pendingItem).toBeInTheDocument()
    expect(screen.getByText('3 comments')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /posting comment/i })).toBeDisabled()

    const [calledPostId, previous, formData] = submitCommentMock.mock.calls[0] ?? []
    expect(calledPostId).toBe(3)
    expect(previous).toEqual(INITIAL_COMMENT_ACTION_STATE)
    expect(formData).toBeInstanceOf(FormData)
    expect(Object.fromEntries(formData as FormData)).toEqual({
      name: 'Ada Lovelace',
      email: 'ADA@example.com',
      body: 'Fresh insight from the test.',
      website: '',
    })

    gate.resolve(successState([makeStored()]))

    await waitFor(() => {
      expect(screen.queryByText(/Sending/i)).not.toBeInTheDocument()
    })

    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(within(items[0]!).getByText('Ada Lovelace')).toBeInTheDocument()
    expect(within(items[0]!).getByText('You')).toBeInTheDocument()
    expect(within(items[0]!).getByText('Fresh insight from the test.')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent("Comment posted — it's now at the top of the list.")
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace')
    expect(screen.getByLabelText('Email')).toHaveValue('ADA@example.com')
    expect(screen.getByLabelText('Comment')).toHaveValue('')

    await waitFor(() => {
      const stored = JSON.parse(window.localStorage.getItem('placeholder:comments:v1:3') ?? '[]')
      expect(stored).toHaveLength(1)
      expect(stored[0]).toMatchObject({ clientKey: 'key-1', body: 'Fresh insight from the test.' })
    })
  })

  it('rolls back the optimistic preview and keeps the draft when the action fails', async () => {
    const user = userEvent.setup()
    const gate = deferred<CommentActionState>()
    submitCommentMock.mockReturnValue(gate.promise)

    render(<CommentsSection postId={3} initialComments={initialComments} />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /post comment/i }))

    expect(await screen.findByText(/Sending/)).toBeInTheDocument()
    gate.resolve({
      status: 'error',
      message: "We couldn't publish your comment right now. Please try again.",
      submitted: [],
    })

    expect(await screen.findByRole('alert')).toHaveTextContent(
      "We couldn't publish your comment right now. Please try again.",
    )
    expect(screen.queryByText(/Sending/i)).not.toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Comment')).toHaveValue('Fresh insight from the test.')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(window.localStorage.getItem('placeholder:comments:v1:3')).toBeNull()
  })

  it('applies field errors returned by the Server Action', async () => {
    const user = userEvent.setup()
    submitCommentMock.mockResolvedValue({
      status: 'error',
      message: 'Please fix the highlighted fields and try again.',
      fieldErrors: { email: 'This email was rejected by the server.' },
      submitted: [],
    })

    render(<CommentsSection postId={3} initialComments={initialComments} />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /post comment/i }))

    expect(await screen.findByText('This email was rejected by the server.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(/please fix the highlighted fields/i)
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })

  it('treats a honeypot success as silent (no comment added, no storage write)', async () => {
    const user = userEvent.setup()
    submitCommentMock.mockResolvedValue({
      status: 'success',
      message: 'Comment published.',
      submitted: [],
      silent: true,
    })

    render(<CommentsSection postId={3} initialComments={initialComments} />)
    await fillValidForm(user)
    await user.click(screen.getByRole('button', { name: /post comment/i }))

    expect(await screen.findByRole('status')).toHaveTextContent('Comment published.')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(window.localStorage.getItem('placeholder:comments:v1:3')).toBeNull()
  })

  it('restores comments created earlier in the same tab after remount', async () => {
    window.localStorage.setItem(
      'placeholder:comments:v1:3',
      JSON.stringify([
        makeStored({
          name: 'Stored Commenter',
          email: 'stored@example.com',
          body: 'Saved in this tab earlier.',
          clientKey: 'stored-1',
        }),
      ]),
    )

    render(<CommentsSection postId={3} initialComments={initialComments} />)

    expect(await screen.findByText('Stored Commenter')).toBeInTheDocument()
    expect(screen.getByText('3 comments')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('Saved in this tab earlier.')
  })

  it('ignores malformed sessionStorage data', () => {
    window.localStorage.setItem('placeholder:comments:v1:3', '{not json')

    render(<CommentsSection postId={3} initialComments={initialComments} />)

    expect(screen.getByText('2 comments')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('keeps both comments across two submissions and passes the accumulated state back', async () => {
    const user = userEvent.setup()
    const first = makeStored({ clientKey: 'key-1', body: 'First new comment' })
    const second = makeStored({ clientKey: 'key-2', body: 'Second new comment' })

    submitCommentMock
      .mockResolvedValueOnce(successState([first]))
      .mockResolvedValueOnce(successState([second, first]))

    render(<CommentsSection postId={3} initialComments={initialComments} />)

    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.type(screen.getByLabelText('Comment'), 'First new comment')
    await user.click(screen.getByRole('button', { name: /post comment/i }))
    await screen.findByText('First new comment')

    await user.type(screen.getByLabelText('Comment'), 'Second new comment')
    await user.click(screen.getByRole('button', { name: /post comment/i }))
    await screen.findByText('Second new comment')

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(4)
    })

    // Second call received the first submission as `previous` state.
    expect(submitCommentMock.mock.calls[1]?.[1]).toMatchObject({
      status: 'success',
      submitted: [expect.objectContaining({ clientKey: 'key-1' })],
    })

    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Second new comment')
    expect(items[1]).toHaveTextContent('First new comment')
  })
})
