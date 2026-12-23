import 'server-only'
import { notFound } from 'next/navigation'
import { getPost } from '@/lib/queries'
import { parsePostId } from '@/lib/routes'
import type { Post } from '@/lib/schemas'

/** Shared by post page, comments page and their metadata: validate param and 404 unknown posts. */
export async function loadPost(rawId: string): Promise<Post> {
  const id = parsePostId(rawId)
  if (id === null) notFound()

  const post = await getPost(id)
  if (!post) notFound()

  return post
}
