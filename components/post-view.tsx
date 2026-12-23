import { ViewTransition } from 'react'
import Link from 'next/link'
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { DiscussionSummary } from '@/components/discussion-summary'
import { PostArrowKeys } from '@/components/post-arrow-keys'
import { readingMinutes } from '@/lib/format'
import { commentsHref, postHref } from '@/lib/routes'
import type { Comment, Post } from '@/lib/schemas'

interface PostViewProps {
  post: Post
  comments: Comment[]
  total: number
}

export function PostView({ post, comments, total }: PostViewProps) {
  // JSONPlaceholder bodies use single newlines as hard wraps; treat blank lines
  // as paragraph breaks and collapse the rest into continuous prose.
  const paragraphs = post.body
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s*\n\s*/g, ' ').trim())
    .filter((paragraph) => paragraph.length > 0)
  const previous = post.id > 1 ? post.id - 1 : null
  const next = post.id < total ? post.id + 1 : null

  return (
    <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14">
      <PostArrowKeys
        previousHref={previous === null ? null : postHref(previous)}
        nextHref={next === null ? null : postHref(next)}
      />
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-full font-mono text-[11px] uppercase tracking-[0.18em] text-muted transition hover:text-accent"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        Back to all stories
      </Link>

      <article className="mx-auto mt-8 max-w-3xl">
        <header>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-ink">
              Post #{post.id}
            </span>
            <span>Author #{post.userId}</span>
            <span className="hidden h-1 w-1 rounded-full bg-line-strong sm:inline-block" aria-hidden="true" />
            <span>{readingMinutes(post.body)} min read</span>
          </div>

          <ViewTransition name={`story-title-${post.id}`} share="morph" default="none">
            <h1 className="text-pretty-balance mt-6 font-serif text-5xl leading-[0.97] tracking-[-0.01em] text-ink sm:text-6xl lg:text-[4.6rem]">
              {post.title}
            </h1>
          </ViewTransition>
        </header>

        <div className="mt-8 h-px w-full bg-line" aria-hidden="true" />

        <div className="mt-8 space-y-6 text-lg leading-[1.8] text-ink-soft sm:text-xl sm:leading-[1.85]">
          {paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className={
                index === 0
                  ? 'first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:font-serif first-letter:text-[4.8rem] first-letter:leading-[0.72] first-letter:text-accent'
                  : undefined
              }
            >
              {paragraph}
            </p>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-2 border-t border-line pt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-muted">
          <span className="rounded-full border border-line bg-surface px-3 py-1.5">story #{post.id}</span>
          <span className="rounded-full border border-line bg-surface px-3 py-1.5">
            author #{post.userId}
          </span>
          <span className="rounded-full border border-line bg-surface px-3 py-1.5">
            {readingMinutes(post.body)} min read
          </span>
        </div>
      </article>

      <section
        aria-labelledby="comments-cta-heading"
        className="mx-auto mt-16 max-w-3xl rounded-[1.75rem] bg-night p-7 text-cream shadow-[0_30px_60px_-40px_rgba(24,22,20,0.8)] sm:p-9"
      >
        <div className="flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cream/50">Discussion</p>
            <DiscussionSummary postId={post.id} initialComments={comments} />
          </div>

          <Link
            href={commentsHref(post.id)}
            className="group inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-accent-solid px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-accent-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cream focus-visible:ring-offset-2 focus-visible:ring-offset-night"
          >
            Read comments &amp; reply
            <ArrowRight
              className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </section>

      <nav
        aria-label="Other stories"
        className="mx-auto mt-8 flex max-w-3xl items-center justify-between gap-3 text-sm"
      >
        {previous ? (
          <Link
            href={postHref(previous)}
            aria-keyshortcuts="ArrowLeft"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong px-5 py-3 font-semibold text-ink transition hover:border-ink hover:bg-surface"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Post #{previous}
          </Link>
        ) : (
          <span />
        )}
        <p className="hidden font-mono text-[10px] uppercase tracking-[0.16em] text-muted lg:block">
          ← → to browse
        </p>
        {next ? (
          <Link
            href={postHref(next)}
            aria-keyshortcuts="ArrowRight"
            className="inline-flex items-center gap-2 rounded-full border border-line-strong px-5 py-3 font-semibold text-ink transition hover:border-ink hover:bg-surface"
          >
            Post #{next}
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  )
}
