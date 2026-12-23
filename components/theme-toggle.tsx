'use client'

import { Moon, Sun } from 'lucide-react'

/**
 * Flips `data-theme` on <html> and remembers the choice. Both icons are always
 * rendered and swapped by CSS, so server HTML and client markup are identical.
 */
export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark'
    root.dataset.theme = next
    try {
      window.localStorage.setItem('placeholder:theme', next)
    } catch {
      // Storage can be unavailable (private mode): the theme still flips for this page view.
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label="Switch color theme"
      title="Switch color theme"
      className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink-soft transition hover:bg-paper-deep hover:text-ink"
    >
      <Sun className="theme-icon-light h-4 w-4" aria-hidden="true" />
      <Moon className="theme-icon-dark h-4 w-4" aria-hidden="true" />
    </button>
  )
}
