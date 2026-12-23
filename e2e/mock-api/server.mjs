#!/usr/bin/env node
/**
 * Local JSONPlaceholder-compatible mock used by the Playwright suite, so E2E
 * runs are deterministic, fast and work offline. It mirrors the parts of the
 * real API the app consumes — including its quirks:
 *
 *   GET  /posts                    → 100 posts (snapshot in posts.json)
 *   GET  /posts/{id}               → a post, or 404 {}
 *   GET  /posts/{id}/comments      → 5 comments (empty list for unknown posts)
 *   POST /posts/{id}/comments      → 201 with id 501 and postId as a STRING,
 *                                    and nothing is persisted
 *
 * Not part of the production app.
 */
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const host = process.env.MOCK_API_HOST ?? '127.0.0.1'
const port = Number(process.env.MOCK_API_PORT ?? 4010)

const here = path.dirname(fileURLToPath(import.meta.url))
const posts = JSON.parse(readFileSync(path.join(here, 'posts.json'), 'utf8'))

const COMMENTS_PER_POST = 5

function commentsFor(postId) {
  return Array.from({ length: COMMENTS_PER_POST }, (_, index) => {
    const number = (postId - 1) * COMMENTS_PER_POST + index + 1
    return {
      postId,
      id: number,
      name: `Reader ${number}`,
      email: `reader${number}@example.com`,
      body: `Comment ${number} on post ${postId}.`,
    }
  })
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload)
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  })
  response.end(body)
}

const server = createServer((request, response) => {
  const url = new URL(request.url ?? '/', `http://${request.headers.host ?? 'localhost'}`)
  const { pathname } = url

  if (pathname === '/__health') {
    sendJson(response, 200, { status: 'ok' })
    return
  }

  if (request.method === 'GET' && pathname === '/posts') {
    sendJson(response, 200, posts)
    return
  }

  let match = /^\/posts\/(\d+)$/.exec(pathname)
  if (request.method === 'GET' && match) {
    const post = posts.find((item) => item.id === Number(match[1]))
    if (!post) {
      sendJson(response, 404, {})
      return
    }
    sendJson(response, 200, post)
    return
  }

  match = /^\/posts\/(\d+)\/comments$/.exec(pathname)
  if (request.method === 'GET' && match) {
    // The real API returns an empty array for unknown posts.
    const postId = Number(match[1])
    const exists = posts.some((item) => item.id === postId)
    sendJson(response, 200, exists ? commentsFor(postId) : [])
    return
  }

  if (request.method === 'POST' && match) {
    let raw = ''
    request.on('data', (chunk) => {
      raw += chunk
      if (raw.length > 64 * 1024) request.destroy()
    })
    request.on('end', () => {
      let payload
      try {
        payload = JSON.parse(raw)
      } catch {
        sendJson(response, 400, {})
        return
      }

      const body = String(payload.body ?? '')

      // Test hooks for deterministic E2E: "[fail]" makes the upstream fail,
      // "[slow]" delays the response so the optimistic preview can be observed.
      if (body.includes('[fail]')) {
        sendJson(response, 500, { error: 'Simulated upstream failure' })
        return
      }

      const respond = () => {
        // JSONPlaceholder echoes the fields with id 501, returns postId as a
        // string and does not store the comment.
        sendJson(response, 201, {
          name: payload.name,
          email: payload.email,
          body: payload.body,
          postId: String(Number(match[1])),
          id: 501,
        })
      }

      if (body.includes('[slow]')) {
        setTimeout(respond, 1200)
      } else {
        respond()
      }
    })
    return
  }

  sendJson(response, 404, {})
})

server.listen(port, host, () => {
  console.log(`Mock JSONPlaceholder listening on http://${host}:${port}`)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0))
  })
}
