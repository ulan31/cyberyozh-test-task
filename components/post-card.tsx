import { ViewTransition } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { Post } from '@/lib/schemas'
import { postHref } from '@/lib/routes'
import { readingMinutes, toSnippet } from '@/lib/format'

interface PostCardProps {
  post: Post
  /** Position in the loaded feed, used for a subtle staggered entrance. */
  index: number
}

export function PostCard({ post, index }: PostCardProps) {
  return (
    <article
      className="group relative flex h-full animate-enter flex-col rounded-2xl border border-line bg-surface p-6 transition duration-300 hover:-translate-y-1 hover:border-ink/25 hover:shadow-[0_22px_45px_-28px_rgba(24,22,20,0.55)] focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-paper"
      style={{ animationDelay: `${(index % 12) * 35}ms` }}
    >
      <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
        <span>{readingMinutes(post.body)} min read</span>
        <span aria-label={`Post number ${post.id}`}>#{String(post.id).padStart(3, '0')}</span>
      </div>

      <ViewTransition name={`story-title-${post.id}`} share="morph" default="none">
        <h3 className="mt-5 font-serif text-[1.7rem] leading-[1.06] tracking-[-0.005em] text-ink">
          <Link
            href={postHref(post.id)}
            className="rounded-sm decoration-accent decoration-2 underline-offset-4 transition group-hover:underline focus-visible:outline-none"
          >
            {post.title}
          </Link>
        </h3>
      </ViewTransition>

      <p className="mt-3 line-clamp-3 text-[0.95rem] leading-relaxed text-muted">
        {toSnippet(post.body, 132)}
      </p>

      <div className="mt-auto flex items-center justify-between gap-4 pt-6">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          Author #{post.userId}
        </span>
        <span
          aria-hidden="true"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink transition group-hover:text-accent"
        >
          Read post
          <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </span>
      </div>
    </article>
  )
}
