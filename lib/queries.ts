import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { getComments as fetchComments, getPost as fetchPost, getPosts } from '@/lib/api'
import { POSTS_PER_PAGE } from '@/lib/routes'
import type { Comment, Post, PostsPage } from '@/lib/schemas'

/*
 * Cached data layer for Next.js 16 Cache Components (`cacheComponents: true`).
 *
 * JSONPlaceholder is a static demo dataset, so entries live for `days` (the
 * preset's expire is one week and revalidate is one day, comfortably inside the
 * thresholds required by `ensureStatic = "navigation"`). Every result is tagged
 * so a real backend could invalidate it with `revalidateTag` / `updateTag`:
 *   - `posts`               → all post lists and pages
 *   - `post-{id}`           → a single post
 *   - `comments-{postId}`   → comments for a post
 *
 * All exported functions return plain, serialisable data, as `'use cache'`
 * requires. Nothing here can ever be imported into a Client Component.
 */

/** Complete post catalogue, shared by pagination and `generateStaticParams`. */
export async function getPostsCatalog(): Promise<Post[]> {
  'use cache'
  cacheLife('days')
  cacheTag('posts')

  return getPosts()
}

/** One cached feed page (12 posts), sliced from the cached catalogue. */
export async function getFeedPage(page = 1): Promise<PostsPage> {
  'use cache'
  cacheLife('days')
  cacheTag('posts', `posts-page-${Math.max(1, page)}`)

  const allPosts = await getPostsCatalog()
  const safePage = Number.isSafeInteger(page) && page > 0 ? page : 1
  const total = allPosts.length
  const totalPages = Math.ceil(total / POSTS_PER_PAGE)
  const start = (safePage - 1) * POSTS_PER_PAGE

  return {
    posts: allPosts.slice(start, start + POSTS_PER_PAGE),
    page: safePage,
    pageSize: POSTS_PER_PAGE,
    total,
    totalPages,
    hasMore: safePage < totalPages,
  }
}

/** A single post, or `null` for an unknown id. */
export async function getPost(id: number): Promise<Post | null> {
  'use cache'
  cacheLife('days')
  cacheTag('posts', `post-${id}`)

  return fetchPost(id)
}

/** Comments for a post. */
export async function getComments(postId: number): Promise<Comment[]> {
  'use cache'
  cacheLife('days')
  cacheTag('comments', `comments-${postId}`)

  return fetchComments(postId)
}
