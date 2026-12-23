import { describe, expect, it } from 'vitest'
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import {
  commentsHref,
  feedHref,
  internalPostRedirects,
  matchPublicPostPath,
  parsePageParam,
  parsePostId,
  postHref,
  POSTS_PER_PAGE,
  publicPostRewrites,
} from '@/lib/routes'

/** Match a pathname against the rewrite rules the same way the Next.js router does. */
function matchRewrite(pathname: string) {
  for (const rule of publicPostRewrites) {
    const matcher = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })
    const params = matcher(pathname)
    if (params) {
      return {
        destination: rule.destination.replace(
          /:([A-Za-z0-9_]+)/g,
          (_, key: string) => String(params[key] ?? `:${key}`),
        ),
        params: params as Record<string, string>,
      }
    }
  }
  return null
}

function matchRedirect(pathname: string) {
  for (const rule of internalPostRedirects) {
    const matcher = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })
    const params = matcher(pathname)
    if (params) {
      return {
        destination: rule.destination.replace(
          /:([A-Za-z0-9_]+)/g,
          (_, key: string) => String(params[key] ?? `:${key}`),
        ),
        permanent: rule.permanent,
      }
    }
  }
  return null
}

describe('parsePostId', () => {
  it('accepts canonical positive integers', () => {
    expect(parsePostId('1')).toBe(1)
    expect(parsePostId('100')).toBe(100)
    expect(parsePostId('9007199254740991')).toBe(Number.MAX_SAFE_INTEGER)
  })

  it.each(['0', '01', '007', '-1', '1.5', '1e3', 'abc', '', ' 1', '1 ', '99999999999999999999'])(
    'rejects %j',
    (raw) => {
      expect(parsePostId(raw)).toBeNull()
    },
  )
})

describe('public URL rewrites (/post-{id} and /post-{id}-comments)', () => {
  it('rewrites /post-{id} to the internal post page', () => {
    expect(matchRewrite('/post-1')).toEqual({
      destination: '/posts/1',
      params: { id: '1' },
    })
    expect(matchRewrite('/post-42')).toEqual({
      destination: '/posts/42',
      params: { id: '42' },
    })
  })

  it('rewrites /post-{id}-comments to the internal comments page', () => {
    expect(matchRewrite('/post-1-comments')).toEqual({
      destination: '/posts/1/comments',
      params: { id: '1' },
    })
    expect(matchRewrite('/post-42-comments')).toEqual({
      destination: '/posts/42/comments',
      params: { id: '42' },
    })
  })

  it('never mistakes /post-1-comments for a post route', () => {
    expect(matchRewrite('/post-1-comments')?.destination).toBe('/posts/1/comments')
    expect(matchRewrite('/post-1')?.destination).toBe('/posts/1')
  })

  it.each([
    '/',
    '/post-',
    '/post-0',
    '/post-01',
    '/post-007',
    '/post-abc',
    '/post-1-extra',
    '/post-1-comments-extra',
    '/post-1/comments',
    '/post-1.5',
    '/post--1',
    '/posts/1',
    '/posts/1/comments',
    '/random',
  ])('lets the router reject %s (no rewrite match → 404)', (pathname) => {
    expect(matchRewrite(pathname)).toBeNull()
  })
})

describe('internal URL redirects', () => {
  it('redirects /posts/:id to /post-{id} permanently', () => {
    expect(matchRedirect('/posts/7')).toEqual({
      destination: '/post-7',
      permanent: true,
    })
  })

  it('redirects /posts/:id/comments to /post-{id}-comments permanently', () => {
    expect(matchRedirect('/posts/7/comments')).toEqual({
      destination: '/post-7-comments',
      permanent: true,
    })
  })

  it.each(['/posts/0', '/posts/01', '/posts/abc', '/posts/7/extra', '/posts/7/comments/extra'])(
    'does not redirect invalid internal path %s',
    (pathname) => {
      expect(matchRedirect(pathname)).toBeNull()
    },
  )
})

describe('href helpers', () => {
  it('builds canonical URLs', () => {
    expect(postHref(7)).toBe('/post-7')
    expect(commentsHref(7)).toBe('/post-7-comments')
  })

  it('builds feed URLs (page 1 is the clean root URL)', () => {
    expect(POSTS_PER_PAGE).toBe(12)
    expect(feedHref(1)).toBe('/')
    expect(feedHref(0)).toBe('/')
    expect(feedHref(2)).toBe('/?page=2')
    expect(feedHref(9)).toBe('/?page=9')
  })

  it('round-trips through the rewrite rules', () => {
    const id = 12
    expect(matchRewrite(postHref(id))?.destination).toBe(`/posts/${id}`)
    expect(matchRewrite(commentsHref(id))?.destination).toBe(`/posts/${id}/comments`)
  })
})

describe('matchPublicPostPath (Proxy canonicalisation)', () => {
  it('recognises canonical public URLs', () => {
    expect(matchPublicPostPath('/post-1')).toEqual({ id: 1, page: 'post', canonical: '/post-1' })
    expect(matchPublicPostPath('/post-42-comments')).toEqual({
      id: 42,
      page: 'comments',
      canonical: '/post-42-comments',
    })
  })

  it('normalises letter case and leading zeroes to the canonical URL', () => {
    expect(matchPublicPostPath('/POST-1')).toMatchObject({ canonical: '/post-1' })
    expect(matchPublicPostPath('/Post-42-Comments')).toMatchObject({
      canonical: '/post-42-comments',
    })
    expect(matchPublicPostPath('/post-007')).toEqual({ id: 7, page: 'post', canonical: '/post-7' })
    expect(matchPublicPostPath('/post-007-comments')).toEqual({
      id: 7,
      page: 'comments',
      canonical: '/post-7-comments',
    })
  })

  it.each([
    '/',
    '/posts/1',
    '/post-',
    '/post-0',
    '/post-000',
    '/post-0-comments',
    '/post-abc',
    '/post-1-extra',
    '/post-1-comments-extra',
    '/post-99999999999999999999',
  ])('returns null for %s', (pathname) => {
    expect(matchPublicPostPath(pathname)).toBeNull()
  })
})

describe('parsePageParam', () => {
  it('parses canonical positive page numbers', () => {
    expect(parsePageParam('2')).toBe(2)
    expect(parsePageParam('9')).toBe(9)
    expect(parsePageParam(['3', '4'])).toBe(3)
  })

  it.each([undefined, '', '0', '01', '-2', '2.5', 'abc', ' 2', '2 '])(
    'falls back to page 1 for %j',
    (raw) => {
      expect(parsePageParam(raw)).toBe(1)
    },
  )

  it('caps unsafe integers at the maximum safe integer (clamped later to the real total)', () => {
    expect(parsePageParam('99999999999999999999')).toBe(Number.MAX_SAFE_INTEGER)
  })
})
