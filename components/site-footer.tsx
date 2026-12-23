import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { LogoMark } from '@/components/logo-mark'
import { COPYRIGHT_YEAR } from '@/lib/format'

const STACK = ['Next.js 16 · App Router', 'React 19 · Server Components', 'TypeScript · strict', 'Tailwind CSS 4']

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-night text-cream">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_0.8fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5 rounded-md" aria-label="Placeholder — home">
            <LogoMark className="h-6 w-6 text-accent" />
            <span className="font-serif text-[1.65rem] leading-none tracking-tight">
              Placeholder<span className="text-accent">.</span>
            </span>
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-cream/65">
            An editorial post explorer built on top of JSONPlaceholder. No database, no secrets — just one
            hundred stories served through the App Router with a little care for the details.
          </p>
        </div>

        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cream/65">Explore</p>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link href="/" className="text-cream/80 transition hover:text-white">
                All stories
              </Link>
            </li>
            <li>
              <a
                href="https://jsonplaceholder.typicode.com"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cream/80 transition hover:text-white"
              >
                JSONPlaceholder API <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a
                href="https://nextjs.org/docs/app"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-cream/80 transition hover:text-white"
              >
                Next.js App Router docs <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-cream/65">Built with</p>
          <ul className="mt-4 space-y-2.5 text-sm text-cream/80">
            {STACK.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-cream/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-5 text-xs leading-relaxed text-cream/50 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© {COPYRIGHT_YEAR} Placeholder. Demo project — not a real publication.</p>
          <p>New comments are saved in this browser only (the demo API doesn&apos;t persist them).</p>
        </div>
      </div>
    </footer>
  )
}
