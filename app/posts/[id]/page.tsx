import type { Metadata } from 'next'
import { JsonLd } from '@/components/json-ld'
import { PostView } from '@/components/post-view'
import { loadPost } from '@/lib/load-post'
import { getComments, getFeedPage } from '@/lib/queries'
import { toSnippet } from '@/lib/format'
import { postHref } from '@/lib/routes'
import { postJsonLd } from '@/lib/structured-data'

/*
 * Internal page behind `/post-{id}` (see `next.config.ts` rewrites).
 * `/posts/{id}` itself permanently redirects to the public `/post-{id}` URL.
 *
 * The complete route must be static output, including for ids that were not
 * prerendered at build time: Next.js then renders fully before responding, so
 * `notFound()` keeps its real 404 status instead of streaming a 200 shell.
 */
export const ensureStatic = 'navigation'

interface PostPageProps {
  params: Promise<{ id: string }>
}

export async function generateStaticParams() {
  const { total } = await getFeedPage(1)
  // JSONPlaceholder ids are contiguous 1..total; prerender every post page.
  return Array.from({ length: total }, (_, index) => ({ id: String(index + 1) }))
}

export default async function PostPage({ params }: PostPageProps) {
  const { id } = await params
  const post = await loadPost(id)
  const [comments, { total }] = await Promise.all([getComments(post.id), getFeedPage(1)])

  return (
    <>
      <JsonLd data={postJsonLd(post, comments.length)} />
      <PostView post={post} comments={comments} total={total} />
    </>
  )
}

export async function generateMetadata({ params }: PostPageProps): Promise<Metadata> {
  const { id } = await params

  try {
    const post = await loadPost(id)
    const description = toSnippet(post.body, 155)
    return {
      title: post.title,
      description,
      alternates: { canonical: postHref(post.id) },
      openGraph: {
        type: 'article',
        title: post.title,
        description,
        url: postHref(post.id),
      },
      twitter: { card: 'summary_large_image', title: post.title, description },
    }
  } catch {
    // `loadPost` calls notFound() for unknown posts; the page renders the 404 UI.
    return { title: 'Post not found' }
  }
}
