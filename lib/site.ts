export const FALLBACK_SITE_URL = 'http://localhost:3000'

/**
 * Public origin used for canonical URLs, robots.txt and sitemap.xml.
 *
 * Resolution order:
 * 1. `SITE_URL` — runtime override (Docker, custom hosting)
 * 2. `NEXT_PUBLIC_SITE_URL` — build-time override
 * 3. Vercel system variables — production domain, then deployment URL
 * 4. localhost fallback
 */
export function getSiteUrl(): string {
  const configured = process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (configured) {
    try {
      return new URL(configured).origin
    } catch {
      // Ignore malformed value and fall through to the next source.
    }
  }

  const vercelHost =
    process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim() || process.env.VERCEL_URL?.trim()
  if (vercelHost) {
    try {
      return new URL(vercelHost.includes('://') ? vercelHost : `https://${vercelHost}`).origin
    } catch {
      // Fall through to localhost.
    }
  }

  return FALLBACK_SITE_URL
}
