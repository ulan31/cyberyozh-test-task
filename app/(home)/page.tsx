import Link from 'next/link'
import { ArrowDown, ArrowUpRight, Sparkles } from 'lucide-react'
import { Feed } from '@/components/feed'
import { JsonLd } from '@/components/json-ld'
import { getFeedPage } from '@/lib/queries'
import { parsePageParam, POSTS_PER_PAGE, postHref } from '@/lib/routes'
import { websiteJsonLd } from '@/lib/structured-data'

/*
 * The feed is driven by ?page, which is request data. With Cache Components a
 * page that reads searchParams either streams behind <Suspense> or renders
 * blocking; blocking keeps the complete list in the HTML (no inline-script
 * reveal needed, works without JavaScript, full list for crawlers) and is
 * fast because every page comes from the `'use cache'` data layer.
 */
export const instant = false

interface HomePageProps {
  searchParams: Promise<{ page?: string | string[] }>
}

export default async function HomePage({ searchParams }: HomePageProps) {
  const { page: pageParam } = await searchParams

  const first = await getFeedPage(1)
  const totalPages = Math.max(1, Math.ceil(first.total / POSTS_PER_PAGE))
  const page = Math.min(parsePageParam(pageParam), totalPages)

  // Each page is cached separately, so expanding to page N fetches only the
  // pages that are not cached yet (never more than the real total).
  const rest = await Promise.all(
    Array.from({ length: page - 1 }, (_, index) => getFeedPage(index + 2)),
  )
  const posts = [first, ...rest].flatMap((feedPage) => feedPage.posts)
  const hasMore = page < totalPages

  const chips = ['Next.js 16', 'Cache Components', 'Server Actions', 'TypeScript']

  return (
    <>
      <JsonLd data={websiteJsonLd()} />
      <section className="relative overflow-hidden border-b border-line">
        <div
          className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]"
          aria-hidden="true"
        />
        <div className="relative mx-auto grid max-w-6xl gap-14 px-5 pb-16 pt-14 sm:px-8 sm:pb-20 sm:pt-20 lg:grid-cols-[1.22fr_0.78fr] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-soft">
              <span className="relative flex h-2 w-2" aria-hidden="true">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
              </span>
              Issue 001 · The placeholder edition
            </p>

            <h1 className="text-pretty-balance mt-6 font-serif text-[3.4rem] leading-[0.93] tracking-[-0.015em] text-ink sm:text-7xl lg:text-[5.4rem]">
              The internet&apos;s most dependable <em className="text-accent">fiction.</em>
            </h1>

            <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              {first.total} stories from the JSONPlaceholder archive — prerendered at build time,
              paginated twelve at a time, and readable even with JavaScript switched off.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="#stories"
                className="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-paper transition hover:bg-accent"
              >
                Browse stories
                <ArrowDown
                  className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
              {first.total > 0 ? (
                <Link
                  href={postHref(first.posts[0]?.id ?? 1)}
                  className="inline-flex items-center gap-2 rounded-full border border-line-strong px-6 py-3.5 text-sm font-semibold text-ink transition hover:border-ink hover:bg-surface"
                >
                  Start reading
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : null}
            </div>
          </div>

          <aside
            className="relative mx-auto hidden w-full max-w-sm lg:mr-0 lg:block"
            aria-label="Archive summary"
          >
            <div
              className="absolute -right-3 -top-3 h-full w-full rotate-3 rounded-[1.75rem] border border-line bg-paper-deep"
              aria-hidden="true"
            />
            <div
              className="absolute -left-2 top-4 h-full w-full -rotate-2 rounded-[1.75rem] border border-line bg-surface/70"
              aria-hidden="true"
            />
            <div className="relative rounded-[1.75rem] border border-ink/10 bg-surface p-7 shadow-[0_30px_60px_-38px_rgba(24,22,20,0.55)]">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                <span>Archive index</span>
                <span>Vol. 01</span>
              </div>

              <p className="mt-7 font-serif text-[6.5rem] leading-[0.8] tracking-tight text-ink">
                {first.total}
              </p>
              <p className="mt-2 font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                placeholder stories
              </p>

              <div className="mt-6 flex flex-wrap gap-1.5 border-t border-line pt-5">
                {chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-full border border-line bg-paper px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-soft"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              <p className="mt-5 flex items-start gap-2 text-sm leading-relaxed text-muted">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                {POSTS_PER_PAGE} stories per page. {totalPages} pages. Zero real events.
              </p>
            </div>
          </aside>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-20">
        <Feed
          posts={posts}
          page={page}
          total={first.total}
          totalPages={totalPages}
          hasMore={hasMore}
        />
      </div>
    </>
  )
}
