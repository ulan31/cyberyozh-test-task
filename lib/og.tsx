import 'server-only'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { ImageResponse } from 'next/og'
import { toSnippet } from '@/lib/format'
import type { Post } from '@/lib/schemas'

export const OG_SIZE = { width: 1200, height: 630 }
export const OG_CONTENT_TYPE = 'image/png'

const PAPER = '#f4f0e7'
const INK = '#181614'
const MUTED = '#6e685e'
const ACCENT = '#c2410c'
const LINE = '#d9d1c2'

type OgFont = {
  name: string
  data: Buffer
  style: 'normal' | 'italic'
  weight: 400
}

let cachedFonts: OgFont[] | null = null

/**
 * Fonts are bundled with the deployment (see `outputFileTracingIncludes` in
 * next.config.ts) so OG images render identically at build time and at runtime.
 */
async function loadFonts(): Promise<OgFont[]> {
  if (cachedFonts) return cachedFonts

  const root = process.cwd()
  const [serif, serifItalic, sans] = await Promise.all([
    readFile(
      path.join(
        root,
        'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff',
      ),
    ),
    readFile(
      path.join(
        root,
        'node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff',
      ),
    ),
    readFile(path.join(root, 'node_modules/geist/dist/fonts/geist-sans/Geist-Regular.ttf')),
  ])

  cachedFonts = [
    { name: 'Instrument Serif', data: serif, style: 'normal', weight: 400 },
    { name: 'Instrument Serif', data: serifItalic, style: 'italic', weight: 400 },
    { name: 'Geist', data: sans, style: 'normal', weight: 400 },
  ]
  return cachedFonts
}

interface OgCardOptions {
  eyebrow: string
  title: string
  description: string
  footerLeft: string
  footerRight: string
}

async function renderCard({
  eyebrow,
  title,
  description,
  footerLeft,
  footerRight,
}: OgCardOptions): Promise<ImageResponse> {
  const fonts = await loadFonts()

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 72,
          background: PAPER,
          color: INK,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderBottom: `1px solid ${LINE}`,
            paddingBottom: 28,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'baseline', fontSize: 46 }}>
            <span style={{ fontFamily: 'Instrument Serif' }}>Placeholder</span>
            <span style={{ fontFamily: 'Instrument Serif', color: ACCENT }}>.</span>
          </div>
          <div
            style={{
              display: 'flex',
              fontFamily: 'Geist',
              fontSize: 18,
              letterSpacing: 4,
              textTransform: 'uppercase',
              color: MUTED,
            }}
          >
            {eyebrow}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div
            style={{
              display: 'flex',
              fontFamily: 'Instrument Serif',
              fontSize: title.length > 70 ? 64 : 82,
              lineHeight: 1.02,
              letterSpacing: -1,
              maxWidth: 1040,
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: 'flex',
              fontFamily: 'Geist',
              fontSize: 27,
              lineHeight: 1.45,
              color: MUTED,
              maxWidth: 940,
            }}
          >
            {description}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            borderTop: `1px solid ${LINE}`,
            paddingTop: 26,
            fontFamily: 'Geist',
            fontSize: 19,
            letterSpacing: 3,
            textTransform: 'uppercase',
            color: MUTED,
          }}
        >
          <div style={{ display: 'flex', color: ACCENT }}>{footerLeft}</div>
          <div style={{ display: 'flex' }}>{footerRight}</div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts },
  )
}

export function renderSiteOgImage(): Promise<ImageResponse> {
  return renderCard({
    eyebrow: 'Issue 001 · JSONPlaceholder',
    title: "The internet's most dependable fiction.",
    description:
      'One hundred stories, prerendered with Next.js 16 Cache Components and readable without JavaScript.',
    footerLeft: 'Next.js 16 · App Router · TypeScript',
    footerRight: 'placeholder-posts',
  })
}

export function renderPostOgImage(post: Post): Promise<ImageResponse> {
  return renderCard({
    eyebrow: `Post #${post.id} · Author #${post.userId}`,
    title: toSnippet(post.title, 96),
    description: toSnippet(post.body, 168),
    footerLeft: `Post #${post.id}`,
    footerRight: 'Placeholder — JSONPlaceholder stories',
  })
}
