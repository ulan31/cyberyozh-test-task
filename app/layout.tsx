import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import '@fontsource/instrument-serif/400.css'
import '@fontsource/instrument-serif/400-italic.css'
import './globals.css'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getSiteUrl } from '@/lib/site'

const siteUrl = getSiteUrl()
const siteDescription =
  'An editorial post explorer built with Next.js App Router, React Server Components and TypeScript. One hundred stories from JSONPlaceholder, paginated twelve at a time.'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Placeholder — Stories from the JSONPlaceholder archive',
    template: '%s · Placeholder',
  },
  description: siteDescription,
  applicationName: 'Placeholder',
  keywords: ['Next.js', 'React', 'TypeScript', 'App Router', 'JSONPlaceholder', 'demo'],
  authors: [{ name: 'Ulan Aliekov' }],
  alternates: {
    canonical: '/',
    types: { 'application/rss+xml': '/feed.xml' },
  },
  openGraph: {
    type: 'website',
    siteName: 'Placeholder',
    title: 'Placeholder — Stories from the JSONPlaceholder archive',
    description: siteDescription,
    url: '/',
    locale: 'en_US',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Placeholder — Stories from the JSONPlaceholder archive',
    description: siteDescription,
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f0e7' },
    { media: '(prefers-color-scheme: dark)', color: '#131210' },
  ],
}

/*
 * Applies the saved (or OS) colour theme before first paint, so there is no
 * flash and the CSS-only theme toggle icons match the actual theme. Kept inline
 * because an external blocking script would cost a round-trip; CSP allows
 * inline scripts (see next.config.ts). Without JavaScript the site stays light.
 */
const themeInitScript = `(function(){try{var s=localStorage.getItem('placeholder:theme');var m=window.matchMedia('(prefers-color-scheme: dark)');var d=s==='dark'||(!s&&m.matches);document.documentElement.dataset.theme=d?'dark':'light';m.addEventListener('change',function(e){if(!localStorage.getItem('placeholder:theme')){document.documentElement.dataset.theme=e.matches?'dark':'light'}})}catch(e){}})()`

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${GeistSans.variable} ${GeistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-paper"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  )
}
