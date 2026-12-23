import { z } from 'zod'

export const COMMENT_MAX_LENGTH = 1000
export const NAME_MAX_LENGTH = 60
export const EMAIL_MAX_LENGTH = 120

export const commentFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Please enter at least 2 characters.')
    .max(NAME_MAX_LENGTH, `Please keep your name under ${NAME_MAX_LENGTH} characters.`),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, 'Email is required.')
    .max(EMAIL_MAX_LENGTH, `Please keep your email under ${EMAIL_MAX_LENGTH} characters.`)
    .pipe(z.email('Please enter a valid email address.')),
  body: z
    .string()
    .trim()
    .min(4, 'Please write at least 4 characters.')
    .max(COMMENT_MAX_LENGTH, `Please keep your comment under ${COMMENT_MAX_LENGTH} characters.`),
})

export type CommentFormValues = z.infer<typeof commentFormSchema>
export type CommentFormField = keyof CommentFormValues
export type CommentFormErrors = Partial<Record<CommentFormField, string>>

export const EMPTY_COMMENT_FORM: CommentFormValues = {
  name: '',
  email: '',
  body: '',
}

type ValidationResult =
  | { success: true; data: CommentFormValues; errors: null }
  | { success: false; data: null; errors: CommentFormErrors }

const FIELDS: readonly CommentFormField[] = ['name', 'email', 'body']

/** Validate + normalize comment form input, returning the first error per field. */
export function validateCommentForm(input: unknown): ValidationResult {
  const parsed = commentFormSchema.safeParse(input)
  if (parsed.success) {
    return { success: true, data: parsed.data, errors: null }
  }

  const flattened = z.flattenError(parsed.error).fieldErrors
  const errors: CommentFormErrors = {}

  for (const field of FIELDS) {
    const message = flattened[field]?.[0]
    if (message) errors[field] = message
  }

  return { success: false, data: null, errors }
}
