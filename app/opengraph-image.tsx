import { OG_CONTENT_TYPE, OG_SIZE, renderSiteOgImage } from '@/lib/og'

export const alt = 'Placeholder — stories from the JSONPlaceholder archive'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

export default function Image() {
  return renderSiteOgImage()
}
