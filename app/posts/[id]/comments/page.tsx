import type { Metadata } from 'next'
import { CommentsView } from '@/components/comments-view'
import { JsonLd } from '@/components/json-ld'
import { loadPost } from '@/lib/load-post'
import { getComments, getFeedPage } from '@/lib/queries'
import { toSnippet } from '@/lib/format'
import { commentsHref } from '@/lib/routes'
import { commentsJsonLd } from '@/lib/structured-data'

/*
 * Internal page behind `/post-{id}-comments` (see `next.config.ts` rewrites).
 * `/posts/{id}/comments` itself permanently redirects to the public URL.
 */
export const ensureStatic = 'navigation'

interface CommentsPageProps {
  params: Promise<{ id: string }>
}

export async function generateStaticParams() {
  const { total } = await getFeedPage(1)
  return Array.from({ length: total }, (_, index) => ({ id: String(index + 1) }))
}

export default async function CommentsPage({ params }: CommentsPageProps) {
  const { id } = await params
  const post = await loadPost(id)
  const comments = await getComments(post.id)

  return (
    <>
      <JsonLd data={commentsJsonLd(post, comments)} />
      <CommentsView post={post} comments={comments} />
    </>
  )
}

export async function generateMetadata({ params }: CommentsPageProps): Promise<Metadata> {
  const { id } = await params

  try {
    const post = await loadPost(id)
    const title = `Comments on “${toSnippet(post.title, 60)}”`
    const description = `Read and join the discussion on post #${post.id}: ${toSnippet(post.title, 90)}`
    const image = {
      url: `/posts/${post.id}/opengraph-image`,
      width: 1200,
      height: 630,
      alt: `Post #${post.id}: ${toSnippet(post.title, 80)}`,
    }
    return {
      title,
      description,
      alternates: { canonical: commentsHref(post.id) },
      openGraph: { title, description, url: commentsHref(post.id), images: [image] },
      twitter: { card: 'summary_large_image', title, description, images: [image.url] },
    }
  } catch {
    return { title: 'Post not found' }
  }
}
