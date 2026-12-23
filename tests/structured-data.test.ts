import { describe, expect, it } from 'vitest'
import type { Comment, Post } from '@/lib/schemas'
import {
  commentsJsonLd,
  postJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from '@/lib/structured-data'

const post: Post = {
  userId: 2,
  id: 7,
  title: 'A <script>alert(1)</script> title & more',
  body: 'Body copy for the structured data test.',
}

const comments: Comment[] = [
  { postId: 7, id: 1, name: 'Ada', email: 'ada@example.com', body: 'Great post!' },
]

describe('serializeJsonLd', () => {
  it('escapes < so titles cannot break out of the script tag', () => {
    const serialized = serializeJsonLd({ title: '</script><script>alert(1)</script>' })
    expect(serialized).not.toContain('</script>')
    expect(serialized).toContain('\\u003c/script>')
  })
})

describe('structured data builders', () => {
  it('describes the website', () => {
    const data = websiteJsonLd()
    expect(data['@context']).toBe('https://schema.org')
    expect(data['@graph'][0]).toMatchObject({ '@type': 'WebSite', name: 'Placeholder' })
  })

  it('describes a post with a BlogPosting and breadcrumbs', () => {
    const data = postJsonLd(post, 5)
    const types = data['@graph'].map((item) => item['@type'])
    expect(types).toEqual(['BlogPosting', 'BreadcrumbList'])

    const article = data['@graph'][0] as Record<string, unknown>
    expect(article).toMatchObject({
      headline: post.title,
      commentCount: 5,
      author: { '@type': 'Person', name: 'Author #2' },
    })
    expect(String(article.url)).toMatch(/\/post-7$/)
  })

  it('describes the comments thread with Comment entries', () => {
    const data = commentsJsonLd(post, comments)
    const types = data['@graph'].map((item) => item['@type'])
    expect(types).toEqual(['DiscussionForumPosting', 'BreadcrumbList'])

    const discussion = data['@graph'][0] as Record<string, unknown>
    expect(discussion.comment).toEqual([
      { '@type': 'Comment', text: 'Great post!', author: { '@type': 'Person', name: 'Ada' } },
    ])
    expect(String(discussion.url)).toMatch(/\/post-7-comments$/)
  })
})
