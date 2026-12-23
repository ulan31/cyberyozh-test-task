import { z } from 'zod'

/**
 * Runtime contracts shared by the server data layer, Server Actions and
 * client components. Everything coming from the network is validated here
 * before it reaches UI code.
 */

export const postSchema = z.object({
  userId: z.number().int().positive(),
  id: z.number().int().positive(),
  title: z.string(),
  body: z.string(),
})

export const commentSchema = z.object({
  // JSONPlaceholder returns numeric postId on GET and a string postId on POST.
  postId: z.coerce.number().int().positive(),
  id: z.number().int().positive(),
  name: z.string(),
  email: z.string(),
  body: z.string(),
})

/** A comment created in this browser tab. JSONPlaceholder doesn't persist it. */
export const storedCommentSchema = commentSchema.extend({
  clientKey: z.string().min(1).max(64),
  createdAt: z.number().int().nonnegative(),
})

export const postListSchema = z.array(postSchema)
export const commentListSchema = z.array(commentSchema)
export const storedCommentListSchema = z.array(storedCommentSchema)

export const postsPageSchema = z.object({
  posts: z.array(postSchema),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
  hasMore: z.boolean(),
})

export type Post = z.infer<typeof postSchema>
export type Comment = z.infer<typeof commentSchema>
export type StoredComment = z.infer<typeof storedCommentSchema>
export type PostsPage = z.infer<typeof postsPageSchema>
