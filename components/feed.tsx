import { FeedPager } from '@/components/feed-pager'
import { PostCard } from '@/components/post-card'
import { POSTS_PER_PAGE } from '@/lib/routes'
import type { Post } from '@/lib/schemas'

interface FeedProps {
  posts: Post[]
  page: number
  total: number
  totalPages: number
  hasMore: boolean
}

/** Server-rendered feed: pages 1..`page` are already loaded (and cached) from the server. */
export function Feed({ posts, page, total, totalPages, hasMore }: FeedProps) {
  return (
    <section id="stories" aria-labelledby="stories-heading" className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-line pb-5">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">The archive</p>
          <h2
            id="stories-heading"
            className="mt-2 font-serif text-4xl leading-none tracking-tight sm:text-5xl"
          >
            Latest stories
          </h2>
        </div>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          Sorted by id · {POSTS_PER_PAGE} per page
        </p>
      </div>

      <div id="post-feed" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post, index) => (
          <PostCard key={post.id} post={post} index={index} />
        ))}
      </div>

      <FeedPager
        page={page}
        shown={posts.length}
        total={total}
        totalPages={totalPages}
        hasMore={hasMore}
      />
    </section>
  )
}
