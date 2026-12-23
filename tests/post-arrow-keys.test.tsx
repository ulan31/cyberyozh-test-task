// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PostArrowKeys } from '@/components/post-arrow-keys'

const pushMock = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}))

beforeEach(() => {
  pushMock.mockReset()
})

describe('PostArrowKeys', () => {
  it('navigates to the previous/next post with ArrowLeft/ArrowRight', () => {
    render(<PostArrowKeys previousHref="/post-1" nextHref="/post-3" />)

    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(pushMock).toHaveBeenLastCalledWith('/post-3')

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(pushMock).toHaveBeenLastCalledWith('/post-1')
    expect(pushMock).toHaveBeenCalledTimes(2)
  })

  it('ignores unrelated keys, modifiers, repeat events and missing neighbours', () => {
    render(<PostArrowKeys previousHref={null} nextHref="/post-3" />)

    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    fireEvent.keyDown(window, { key: 'Enter' })
    fireEvent.keyDown(window, { key: 'ArrowRight', metaKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', shiftKey: true })
    fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true })

    expect(pushMock).not.toHaveBeenCalled()
  })

  it('does not navigate while typing in an interactive field', () => {
    render(
      <div>
        <PostArrowKeys previousHref="/post-1" nextHref="/post-3" />
        <input aria-label="Name" />
        <textarea aria-label="Comment" />
      </div>,
    )

    fireEvent.keyDown(document.querySelector('input')!, { key: 'ArrowRight' })
    fireEvent.keyDown(document.querySelector('textarea')!, { key: 'ArrowLeft' })

    expect(pushMock).not.toHaveBeenCalled()

    fireEvent.keyDown(document.body, { key: 'ArrowRight' })
    expect(pushMock).toHaveBeenCalledWith('/post-3')
  })
})
