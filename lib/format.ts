/** Presentation helpers — pure functions, covered by unit tests. */

/** Publication year shown in the footer; a constant keeps server prerender deterministic. */
export const COPYRIGHT_YEAR = 2026

/** Collapse whitespace and cut text at a word boundary with an ellipsis. */
export function toSnippet(text: string, maxLength = 150): string {
  const normalized = text.replace(/\s+/g, ' ').trim()
  if (normalized.length <= maxLength) return normalized

  const slice = normalized.slice(0, maxLength)
  const lastSpace = slice.lastIndexOf(' ')
  const cut = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice
  return `${cut.replace(/[\s,.;:!?-]+$/, '')}…`
}

/** Rough reading time in minutes, assuming 200 words per minute (minimum 1). */
export function readingMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / 200))
}

/** Up to two initials for an avatar placeholder. */
export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)

  if (parts.length === 0) return '?'

  const first = parts[0]?.[0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : ''
  return `${first}${last}`.toUpperCase() || '?'
}

const AVATAR_TONES = [
  'bg-[#f5d5c4] text-[#8a3518]',
  'bg-[#d6e5da] text-[#2c5a43]',
  'bg-[#d9e1f2] text-[#2f4470]',
  'bg-[#f1e2b8] text-[#6c5314]',
  'bg-[#ead7e6] text-[#6a315c]',
  'bg-[#d3e7e6] text-[#215856]',
] as const

/** Deterministic, accessible pastel tone for a comment avatar. */
export function avatarTone(seed: string): string {
  let hash = 0
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }
  return AVATAR_TONES[hash % AVATAR_TONES.length] ?? AVATAR_TONES[0]
}

/** Short, human-friendly error copy from an unknown thrown value. */
export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}
