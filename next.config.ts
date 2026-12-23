import type { NextConfig } from 'next'
import { internalPostRedirects, publicPostRewrites } from './lib/routes'

const isDev = process.env.NODE_ENV !== 'production'

/*
 * Next.js streams the RSC payload through inline <script> tags, so a nonce-based
 * CSP would force every page to render dynamically. This policy keeps static
 * assets cacheable and still blocks third-party scripts, framing, plugins,
 * <base> hijacking and form posts to other origins.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? ' ws:' : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ')

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  },
]

const nextConfig: NextConfig = {
  // Produces a self-contained `.next/standalone/server.js` for the Docker runtime stage.
  output: 'standalone',
  poweredByHeader: false,
  reactStrictMode: true,
  // Next.js 16 defaults: explicit `'use cache'` data/UI caching + Partial Prefetching.
  cacheComponents: true,
  partialPrefetching: true,
  // React Compiler: automatic memoization for Client Components (SWC integration).
  reactCompiler: true,
  // Bundle the self-hosted OG-image fonts with the image routes.
  outputFileTracingIncludes: {
    '/opengraph-image': [
      './node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff',
      './node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff',
      './node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf',
    ],
    '/posts/[id]/opengraph-image': [
      './node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff',
      './node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff',
      './node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf',
    ],
  },

  /*
   * The non-standard URLs from the task. `/post-7` is rewritten to the internal
   * `app/posts/[id]` route and `/post-7-comments` to `app/posts/[id]/comments`.
   * The `([1-9]\d*)` constraint rejects `/post-abc`, `/post-0` and `/post-01`
   * at the router level, before any page code runs.
   */
  async rewrites() {
    return publicPostRewrites
  },

  /* Internal paths stay reachable only as permanent redirects: one canonical URL per page. */
  async redirects() {
    return internalPostRedirects
  },

  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },
}

export default nextConfig
