import { OG_CONTENT_TYPE, OG_SIZE, renderPostOgImage, renderSiteOgImage } from '@/lib/og'
import { getPost, getFeedPage } from '@/lib/queries'
import { parsePostId } from '@/lib/routes'

export const alt = 'Post preview'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

interface ImageProps {
  params: Promise<{ id: string }>
}

/** One social card per post, generated from the post itself. */
export async function generateStaticParams() {
  const { total } = await getFeedPage(1)
  return Array.from({ length: total }, (_, index) => ({ id: String(index + 1) }))
}

export default async function Image({ params }: ImageProps) {
  const { id } = await params
  const postId = parsePostId(id)
  const post = postId === null ? null : await getPost(postId)

  return post ? renderPostOgImage(post) : renderSiteOgImage()
}
