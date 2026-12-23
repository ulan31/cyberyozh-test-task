#!/usr/bin/env node
/**
 * Waits until the upstream API is reachable before `next build`.
 * With Cache Components + `generateStaticParams` the build prerenders all 100
 * posts and 100 comment pages, so the API (local mock or real JSONPlaceholder)
 * must be up first. Used by the Playwright webServer command.
 */
const base = (process.env.JSONPLACEHOLDER_API_URL ?? 'https://jsonplaceholder.typicode.com').replace(
  /\/+$/,
  '',
)
const deadline = Date.now() + 60_000
const probeUrl = `${base}/posts/1`

while (Date.now() < deadline) {
  try {
    const response = await fetch(probeUrl, { signal: AbortSignal.timeout(3_000) })
    if (response.ok) {
      console.log(`Upstream API is ready: ${base}`)
      process.exit(0)
    }
  } catch {
    // Retry until the deadline.
  }
  await new Promise((resolve) => setTimeout(resolve, 500))
}

console.error(`Upstream API did not become ready in time: ${probeUrl}`)
process.exit(1)
