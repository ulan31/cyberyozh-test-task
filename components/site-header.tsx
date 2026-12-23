import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { LogoMark } from '@/components/logo-mark'
import { ThemeToggle } from '@/components/theme-toggle'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          aria-label="Placeholder — home"
          className="group inline-flex items-center gap-2.5 rounded-md"
        >
          <LogoMark className="h-6 w-6 text-accent transition-transform duration-500 group-hover:rotate-90" />
          <span className="font-serif text-[1.65rem] leading-none tracking-tight text-ink">
            Placeholder<span className="text-accent">.</span>
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-1 sm:gap-2">
          <Link
            href="/#stories"
            className="rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-paper-deep hover:text-ink"
          >
            Stories
          </Link>
          <a
            href="https://jsonplaceholder.typicode.com"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition hover:bg-paper-deep hover:text-ink"
          >
            API
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  )
}
