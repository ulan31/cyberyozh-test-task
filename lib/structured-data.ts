import type { Comment, Post } from '@/lib/schemas'
import { commentsHref, postHref } from '@/lib/routes'
import { getSiteUrl } from '@/lib/site'

/** JSON.stringify with `<` escaped so data can never break out of the script tag. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

const ORGANIZATION = {
  '@type': 'Organization',
  name: 'Placeholder',
  url: getSiteUrl,
}

function author(userId: number) {
  return { '@type': 'Person', name: `Author #${userId}` }
}

function breadcrumbs(items: Array<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${getSiteUrl()}${item.path}`,
    })),
  }
}

export function websiteJsonLd() {
  const base = getSiteUrl()
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'Placeholder',
        url: base,
        description:
          'An editorial post explorer over the JSONPlaceholder archive, built with Next.js App Router.',
        inLanguage: 'en',
      },
    ],
  }
}

export function postJsonLd(post: Post, commentCount: number) {
  const base = getSiteUrl()
  const url = `${base}${postHref(post.id)}`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.body.replace(/\s+/g, ' ').trim().slice(0, 200),
        articleBody: post.body,
        url,
        mainEntityOfPage: url,
        inLanguage: 'en',
        author: author(post.userId),
        publisher: { ...ORGANIZATION, url: base },
        commentCount,
        isPartOf: { '@type': 'Blog', name: 'Placeholder', url: base },
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: `Post #${post.id}`, path: postHref(post.id) },
      ]),
    ],
  }
}

export function commentsJsonLd(post: Post, comments: Comment[]) {
  const base = getSiteUrl()
  const url = `${base}${commentsHref(post.id)}`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'DiscussionForumPosting',
        headline: `Comments on ${post.title}`,
        url,
        mainEntityOfPage: url,
        inLanguage: 'en',
        author: author(post.userId),
        publisher: { ...ORGANIZATION, url: base },
        comment: comments.map((comment) => ({
          '@type': 'Comment',
          text: comment.body,
          author: { '@type': 'Person', name: comment.name },
        })),
      },
      breadcrumbs([
        { name: 'Home', path: '/' },
        { name: `Post #${post.id}`, path: postHref(post.id) },
        { name: 'Comments', path: commentsHref(post.id) },
      ]),
    ],
  }
}
