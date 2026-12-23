import type { MetadataRoute } from 'next'
import { getPostsCatalog } from '@/lib/queries'
import { commentsHref, postHref } from '@/lib/routes'
import { getSiteUrl } from '@/lib/site'

/** Prerendered at build time from the cached post catalogue. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl()
  const posts = await getPostsCatalog()

  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    ...posts.flatMap((post) => [
      {
        url: `${base}${postHref(post.id)}`,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      },
      {
        url: `${base}${commentsHref(post.id)}`,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      },
    ]),
  ]
}
