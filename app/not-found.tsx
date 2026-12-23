import Link from 'next/link'
import { ArrowRight } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="relative overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 bg-grid opacity-50 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative mx-auto max-w-6xl px-5 py-24 sm:px-8 sm:py-32">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          404 · Page not found
        </p>
        <p className="mt-6 font-serif text-[7rem] leading-none tracking-tight text-ink sm:text-[10rem]">
          Lost<span className="text-accent">.</span>
        </p>
        <h1 className="mt-2 max-w-xl font-serif text-4xl leading-tight sm:text-5xl">
          Even placeholders have their limits.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
          We couldn&apos;t find a story behind this URL. Posts live at{' '}
          <code className="rounded bg-paper-deep px-1.5 py-0.5 font-mono text-sm text-ink">/post-1</code>{' '}
          and their threads at{' '}
          <code className="rounded bg-paper-deep px-1.5 py-0.5 font-mono text-sm text-ink">
            /post-1-comments
          </code>
          . Maybe start from the archive instead.
        </p>
        <Link
          href="/"
          className="group mt-8 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-paper transition hover:bg-accent"
        >
          Browse all stories
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
