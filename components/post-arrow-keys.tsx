'use client'

import { useLayoutEffect } from 'react'
import { useRouter } from 'next/navigation'

interface PostArrowKeysProps {
  previousHref: string | null
  nextHref: string | null
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target.closest("input, textarea, select, [contenteditable='true'], [role='textbox']") !== null
  )
}

/**
 * ← / → move between neighbouring posts, except while typing in a field or
 * when a modifier key / repeated key event is involved. Layout effect keeps
 * only one listener active during route transitions.
 */
export function PostArrowKeys({ previousHref, nextHref }: PostArrowKeysProps) {
  const router = useRouter()

  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat) return
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      if (isInteractiveTarget(event.target)) return

      const href =
        event.key === 'ArrowLeft' ? previousHref : event.key === 'ArrowRight' ? nextHref : null
      if (!href) return

      event.preventDefault()
      router.push(href)
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [previousHref, nextHref, router])

  return null
}
