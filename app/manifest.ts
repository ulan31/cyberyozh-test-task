import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Placeholder — JSONPlaceholder stories',
    short_name: 'Placeholder',
    description:
      'An editorial post explorer over the JSONPlaceholder archive, built with Next.js App Router.',
    start_url: '/',
    display: 'standalone',
    background_color: '#f4f0e7',
    theme_color: '#f4f0e7',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  }
}
