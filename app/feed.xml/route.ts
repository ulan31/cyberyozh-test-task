import { toSnippet } from '@/lib/format'
import { getPostsCatalog } from '@/lib/queries'
import { postHref } from '@/lib/routes'
import { getSiteUrl } from '@/lib/site'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * RSS 2.0 feed. With Cache Components this GET handler only reads cached data,
 * so Next.js prerenders it as a static route at build time.
 */
export async function GET() {
  const base = getSiteUrl()
  const posts = (await getPostsCatalog()).slice(0, 50)

  const items = posts
    .map((post) => {
      const url = `${base}${postHref(post.id)}`
      return [
        '    <item>',
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <author>author-${post.userId}@placeholder.local (Author #${post.userId})</author>`,
        `      <description>${escapeXml(toSnippet(post.body, 240))}</description>`,
        '    </item>',
      ].join('\n')
    })
    .join('\n')

  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    '    <title>Placeholder — JSONPlaceholder stories</title>',
    `    <link>${escapeXml(base)}/</link>`,
    '    <description>An editorial post explorer over the JSONPlaceholder archive.</description>',
    '    <language>en</language>',
    `    <atom:link href="${escapeXml(base)}/feed.xml" rel="self" type="application/rss+xml" />`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n')

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
