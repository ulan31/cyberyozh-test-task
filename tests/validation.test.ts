import { describe, expect, it } from 'vitest'
import { COMMENT_MAX_LENGTH, validateCommentForm } from '@/lib/validation'

const validInput = {
  name: '  Ada Lovelace ',
  email: '  ADA@Example.COM ',
  body: '  A thoughtful comment.  ',
}

describe('validateCommentForm', () => {
  it('normalizes valid input', () => {
    const result = validateCommentForm(validInput)
    expect(result).toEqual({
      success: true,
      data: { name: 'Ada Lovelace', email: 'ada@example.com', body: 'A thoughtful comment.' },
      errors: null,
    })
  })

  it('reports one clear error per empty field', () => {
    const result = validateCommentForm({ name: '', email: '', body: '' })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errors).toEqual({
      name: 'Please enter at least 2 characters.',
      email: 'Email is required.',
      body: 'Please write at least 4 characters.',
    })
  })

  it('rejects an invalid email', () => {
    const result = validateCommentForm({ ...validInput, email: 'not-an-email' })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errors.email).toBe('Please enter a valid email address.')
    expect(result.errors.name).toBeUndefined()
  })

  it('rejects whitespace-only input', () => {
    const result = validateCommentForm({ name: '   ', email: 'a@b.co', body: '     ' })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errors.name).toBeDefined()
    expect(result.errors.body).toBeDefined()
  })

  it('rejects overlong fields', () => {
    const result = validateCommentForm({
      ...validInput,
      name: 'a'.repeat(61),
      email: `${'a'.repeat(120)}@example.com`,
      body: 'b'.repeat(COMMENT_MAX_LENGTH + 1),
    })
    expect(result.success).toBe(false)
    if (result.success) return
    expect(result.errors.name).toContain('under 60')
    expect(result.errors.email).toContain('under 120')
    expect(result.errors.body).toContain(`under ${COMMENT_MAX_LENGTH}`)
  })

  it('handles non-object payloads without throwing', () => {
    for (const input of [null, undefined, 'text', 42, []]) {
      const result = validateCommentForm(input)
      expect(result.success).toBe(false)
    }
  })
})
