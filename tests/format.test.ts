import { describe, expect, it } from 'vitest'
import { avatarTone, errorMessage, getInitials, readingMinutes, toSnippet } from '@/lib/format'

describe('toSnippet', () => {
  it('returns short text unchanged except whitespace normalization', () => {
    expect(toSnippet('  Hello   world \n again  ')).toBe('Hello world again')
  })

  it('cuts at a word boundary and appends an ellipsis', () => {
    const text = 'alpha beta gamma delta epsilon zeta eta theta'
    const snippet = toSnippet(text, 20)
    expect(snippet.endsWith('…')).toBe(true)
    expect(snippet).toBe('alpha beta gamma…')
    expect(snippet.length).toBeLessThanOrEqual(21)
  })

  it('hard-cuts a single very long word', () => {
    expect(toSnippet('a'.repeat(40), 10)).toBe(`${'a'.repeat(10)}…`)
  })

  it('does not leave trailing punctuation before the ellipsis', () => {
    expect(toSnippet('word, next, another', 6)).toBe('word…')
  })
})

describe('readingMinutes', () => {
  it('returns at least one minute', () => {
    expect(readingMinutes('')).toBe(1)
    expect(readingMinutes('one two three')).toBe(1)
  })

  it('rounds up at 200 words per minute', () => {
    const words = (count: number) => Array.from({ length: count }, () => 'word').join(' ')
    expect(readingMinutes(words(200))).toBe(1)
    expect(readingMinutes(words(201))).toBe(2)
    expect(readingMinutes(words(450))).toBe(3)
  })
})

describe('getInitials', () => {
  it('takes first and last initials', () => {
    expect(getInitials('Ada Lovelace')).toBe('AL')
    expect(getInitials('grace brewster hopper')).toBe('GH')
  })

  it('handles single names and blanks', () => {
    expect(getInitials('Plato')).toBe('P')
    expect(getInitials('   ')).toBe('?')
  })
})

describe('avatarTone', () => {
  it('is deterministic for the same seed and picks from the palette', () => {
    const first = avatarTone('ada@example.com')
    const second = avatarTone('ada@example.com')
    expect(first).toBe(second)
    expect(first).toMatch(/^bg-\[/)
  })

  it('varies across different seeds', () => {
    const tones = new Set(
      Array.from({ length: 20 }, (_, index) => avatarTone(`user-${index}@example.com`)),
    )
    expect(tones.size).toBeGreaterThan(1)
  })
})

describe('errorMessage', () => {
  it('uses the error message when present', () => {
    expect(errorMessage(new Error('Boom'), 'fallback')).toBe('Boom')
  })

  it('falls back for empty or non-error values', () => {
    expect(errorMessage(new Error(''), 'fallback')).toBe('fallback')
    expect(errorMessage('nope', 'fallback')).toBe('fallback')
    expect(errorMessage(null, 'fallback')).toBe('fallback')
  })
})
