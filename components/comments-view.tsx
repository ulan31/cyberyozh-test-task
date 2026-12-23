import Link from 'next/link'
import { ArrowLeft, ArrowUpRight } from 'lucide-react'
import { CommentsSection } from '@/components/comments-section'
import { postHref } from '@/lib/routes'
import type { Comment, Post } from '@/lib/schemas'

interface CommentsViewProps {
  post: Post
  comments: Comment[]
}

export function CommentsView({ post, comments }: CommentsViewProps) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All stories
        </Link>
        <Link
          href={postHref(post.id)}
          className="inline-flex items-center gap-1.5 rounded-full font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
        >
          Back to post #{post.id}
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </nav>

      <header className="mt-8 max-w-3xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          Discussion · Post #{post.id}
        </p>
        <h1 className="text-pretty-balance mt-3 font-serif text-5xl leading-[0.96] tracking-[-0.01em] text-ink sm:text-6xl">
          Join the <em className="text-accent">conversation.</em>
        </h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          On{' '}
          <Link
            href={postHref(post.id)}
            className="font-medium text-ink underline decoration-line-strong decoration-2 underline-offset-4 transition hover:text-accent hover:decoration-accent"
          >
            {post.title}
          </Link>
        </p>
      </header>

      <CommentsSection postId={post.id} initialComments={comments} />
    </div>
  )
}
