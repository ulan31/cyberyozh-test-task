import { serializeJsonLd } from '@/lib/structured-data'

/** Structured data block for search engines; `<` is escaped by `serializeJsonLd`. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  )
}
