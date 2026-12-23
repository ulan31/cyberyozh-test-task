import { expect, test } from '@playwright/test'

test.describe('home feed', () => {
  test('shows 12 posts, expands through the URL, focuses new content and survives reload/back', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(page.getByRole('heading', { level: 1 })).toContainText('dependable')
    const cards = page.locator('#post-feed article')
    await expect(cards).toHaveCount(12)
    await expect(cards.first()).toContainText('sunt aut facere repellat provident')
    await expect(page.getByText('Showing 12 of 100 stories')).toBeVisible()

    await page.getByRole('link', { name: /show more/i }).click()

    await expect(page).toHaveURL(/\/\?page=2$/)
    await expect(cards).toHaveCount(24)
    await expect(cards.nth(12)).toContainText('dolorum ut in voluptas mollitia')
    await expect(page.getByRole('status')).toHaveText('Showing 24 of 100 stories')
    // Accessible "load more": focus lands on the first newly loaded story.
    await expect(page.locator('#post-feed article a').nth(12)).toBeFocused()

    // The expanded state is in the URL, so a reload keeps all 24 stories.
    await page.reload()
    await expect(cards).toHaveCount(24)
    await expect(page).toHaveURL(/\/\?page=2$/)

    // Open a story and come back: the previous route (and its URL) is restored.
    await page.locator('#post-feed article a').first().click()
    await expect(page).toHaveURL(/\/post-1$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/\?page=2$/)
    await expect(page.locator('#post-feed article')).toHaveCount(24)
  })

  test('handles deep links and clamps invalid or oversized page parameters', async ({ page }) => {
    await page.goto('/?page=3')
    await expect(page.locator('#post-feed article')).toHaveCount(36)
    await expect(page.getByText('Showing 36 of 100 stories')).toBeVisible()

    await page.goto('/?page=999')
    await expect(page.locator('#post-feed article')).toHaveCount(100)
    await expect(page.getByText(/you've reached the end/i)).toBeVisible()
    await expect(page.getByText('All 100 stories loaded')).toBeVisible()

    await page.goto('/?page=abc')
    await expect(page.locator('#post-feed article')).toHaveCount(12)
    await expect(page.getByText('Showing 12 of 100 stories')).toBeVisible()
  })

  test('follows a card to the post page and then to comments', async ({ page }) => {
    await page.goto('/')

    await page.locator('#post-feed article a').first().click()

    await expect(page).toHaveURL(/\/post-1$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'sunt aut facere repellat provident occaecati excepturi optio reprehenderit',
    )
    // The previous feed stays hidden in the DOM (React Activity), so scope to the article.
    await expect(page.getByRole('article').getByText('quia et suscipit')).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Other stories' })).toContainText('Post #2')

    await page.getByRole('link', { name: /read comments & reply/i }).click()

    await expect(page).toHaveURL(/\/post-1-comments$/)
    await expect(page.getByRole('heading', { name: /join the/i })).toBeVisible()
    await expect(page.locator('main ul > li')).toHaveCount(5)
  })

  test('moves between neighbouring posts with ArrowLeft / ArrowRight', async ({ page }) => {
    await page.goto('/post-1')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'sunt aut facere repellat provident occaecati excepturi optio reprehenderit',
    )

    await page.keyboard.press('ArrowRight')
    await expect(page).toHaveURL(/\/post-2$/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('qui est esse')

    await page.keyboard.press('ArrowLeft')
    await expect(page).toHaveURL(/\/post-1$/)
  })
})

const liveApi = Boolean(process.env.E2E_API_URL?.trim())

test.describe('comments', () => {
  test('validates fields, publishes with an optimistic preview and persists across reload', async ({
    page,
  }) => {
    await page.goto('/post-2-comments')

    const submit = page.getByRole('button', { name: /post comment/i })
    await expect(submit).toBeEnabled()

    await submit.click()
    await expect(page.getByText('Please enter at least 2 characters.')).toBeVisible()
    await expect(page.getByText('Email is required.')).toBeVisible()
    await expect(page.getByText('Please write at least 4 characters.')).toBeVisible()
    await expect(page.getByLabel('Name', { exact: true })).toBeFocused()

    const items = page.locator('main ul > li')
    await expect(items).toHaveCount(5)

    // "[slow]" makes the local mock delay the upstream POST by 1.2s so the
    // optimistic preview is observable before the Server Action resolves.
    // The real API has no such hook, so the live run checks only the result.
    const text = liveApi
      ? 'Comment from the live E2E run.'
      : 'Optimistic [slow] comment from E2E.'
    await page.getByLabel('Name', { exact: true }).fill('Playwright Tester')
    await page.getByLabel('Email', { exact: true }).fill('playwright@example.com')
    await page.getByLabel('Comment', { exact: true }).fill(text)
    await submit.click()

    if (!liveApi) {
      await expect(page.getByText('Sending…')).toBeVisible()
      await expect(items.first()).toContainText(text)
      await expect(page.getByText('6 comments')).toBeVisible()
    }

    await expect(page.getByText('Comment posted —')).toBeVisible()
    await expect(page.getByText('Sending…')).toHaveCount(0)
    await expect(items).toHaveCount(6)
    await expect(items.first()).toContainText(text)
    await expect(items.first()).toContainText('Playwright Tester')
    await expect(items.first()).toContainText('You')
    await expect(page.getByLabel('Comment', { exact: true })).toHaveValue('')
    await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Playwright Tester')

    // JSONPlaceholder doesn't persist POSTed comments; sessionStorage keeps them in the tab.
    await page.reload()
    await expect(page.locator('main ul > li')).toHaveCount(6)
    await expect(page.locator('main ul > li').first()).toContainText(text)
  })

  test('rolls back the optimistic preview and keeps the draft when upstream fails', async ({
    page,
  }) => {
    test.skip(liveApi, 'uses the local mock [fail] hook')
    await page.goto('/post-2-comments')

    const submit = page.getByRole('button', { name: /post comment/i })
    await expect(submit).toBeEnabled()

    // "[fail]" makes the local mock answer the POST with a 500.
    const text = 'Will fail [fail] on upstream.'
    await page.getByLabel('Name', { exact: true }).fill('Playwright Tester')
    await page.getByLabel('Email', { exact: true }).fill('playwright@example.com')
    await page.getByLabel('Comment', { exact: true }).fill(text)
    await submit.click()

    await expect(page.locator('form [role="alert"]')).toContainText(
      "We couldn't publish your comment right now. Please try again.",
    )
    await expect(page.getByText('Sending…')).toHaveCount(0)
    await expect(page.locator('main ul > li')).toHaveCount(5)
    await expect(page.getByLabel('Comment', { exact: true })).toHaveValue(text)
    await expect(submit).toBeEnabled()
  })

  test('syncs new comments across tabs and updates the post page count', async ({
    page,
    context,
  }) => {
    await page.goto('/post-2')
    await expect(page.getByRole('heading', { name: /5 responses so far/i })).toBeVisible()

    const secondTab = await context.newPage()
    await secondTab.goto('/post-2-comments')
    const submit = secondTab.getByRole('button', { name: /post comment/i })
    await expect(submit).toBeEnabled()

    await secondTab.getByLabel('Name', { exact: true }).fill('Cross Tab')
    await secondTab.getByLabel('Email', { exact: true }).fill('tabs@example.com')
    await secondTab.getByLabel('Comment', { exact: true }).fill('Comment from another tab.')
    await submit.click()

    await expect(secondTab.getByText('Comment posted —')).toBeVisible()
    await expect(secondTab.locator('main ul > li')).toHaveCount(6)

    // localStorage + `storage` event update the already-open post page.
    await expect(page.getByRole('heading', { name: /6 responses so far/i })).toBeVisible()
    await secondTab.close()
  })
})

test.describe('non-standard routing', () => {
  test('serves public /post-{id} and /post-{id}-comments URLs directly', async ({ page }) => {
    const postResponse = await page.goto('/post-5')
    expect(postResponse?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('nesciunt quas odio')

    const commentsResponse = await page.goto('/post-5-comments')
    expect(commentsResponse?.status()).toBe(200)
    await expect(page.getByRole('heading', { name: 'Leave a comment' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Responses' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'nesciunt quas odio' })).toBeVisible()
  })

  test('permanently redirects internal /posts/... URLs to their canonical public URL', async ({
    request,
  }) => {
    const postRedirect = await request.get('/posts/5', { maxRedirects: 0 })
    expect(postRedirect.status()).toBe(308)
    expect(postRedirect.headers()['location']).toBe('/post-5')

    const commentsRedirect = await request.get('/posts/5/comments', { maxRedirects: 0 })
    expect(commentsRedirect.status()).toBe(308)
    expect(commentsRedirect.headers()['location']).toBe('/post-5-comments')
  })

  test('canonicalises letter case and leading zeroes with a single 308', async ({ request }) => {
    for (const [from, to] of [
      ['/POST-5', '/post-5'],
      ['/Post-5-Comments', '/post-5-comments'],
      ['/post-007', '/post-7'],
      ['/post-007-comments', '/post-7-comments'],
    ] as const) {
      const response = await request.get(from, { maxRedirects: 0 })
      expect(response.status(), from).toBe(308)
      expect(response.headers()['location'], from).toBe(to)
    }
  })

  test('returns a real 404 status and server-rendered not-found UI for unknown paths', async ({
    page,
  }) => {
    for (const path of [
      '/post-999',
      '/post-abc',
      '/post-0',
      '/post-1-extra',
      '/posts/abc',
      '/posts/01',
    ]) {
      const response = await page.goto(path)
      expect(response?.status(), path).toBe(404)
      await expect(page.getByRole('heading', { name: /even placeholders have their limits/i })).toBeVisible()
    }
  })
})

test.describe('production hardening & metadata', () => {
  test('sends security headers and renders pages without console errors', async ({ page, request }) => {
    const response = await request.get('/')
    expect(response.status()).toBe(200)
    const headers = response.headers()
    expect(headers['content-security-policy']).toContain("default-src 'self'")
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('DENY')
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['x-powered-by']).toBeUndefined()

    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })

    await page.goto('/')
    await page.getByRole('link', { name: /show more/i }).click()
    await expect(page).toHaveURL(/\/\?page=2$/)
    await page.goto('/post-1')
    await page.goto('/post-1-comments')
    await page.waitForLoadState('networkidle')

    expect(errors).toEqual([])
  })

  test('toggles the color theme and remembers the choice', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')

    await page.getByRole('button', { name: 'Switch color theme' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    await page.getByRole('button', { name: 'Switch color theme' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  })

  test('exposes canonical, OG image, JSON-LD, RSS and manifest', async ({ page, request }) => {
    await page.goto('/post-1')

    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href')
    expect(canonical).toMatch(/\/post-1$/)
    expect(canonical).toMatch(/^http:\/\/127\.0\.0\.1:/)

    const ogImage = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(ogImage).toBeTruthy()
    const ogResponse = await request.get(ogImage!)
    expect(ogResponse.status()).toBe(200)
    expect(ogResponse.headers()['content-type']).toBe('image/png')
    expect((await ogResponse.body()).length).toBeGreaterThan(10_000)

    const ldBlocks = await page.locator('script[type="application/ld+json"]').allTextContents()
    const parsed = JSON.parse(ldBlocks[0] ?? '{}') as Record<string, unknown>
    expect(parsed['@context']).toBe('https://schema.org')
    expect(JSON.stringify(parsed)).toContain('BlogPosting')

    const commentsPage = await page.goto('/post-1-comments')
    expect(commentsPage?.status()).toBe(200)
    const commentsOgImage = await page.locator('meta[property="og:image"]').getAttribute('content')
    expect(commentsOgImage).toContain('/posts/1/opengraph-image')
    const commentsLd = JSON.parse(
      (await page.locator('script[type="application/ld+json"]').first().textContent()) ?? '{}',
    ) as Record<string, unknown>
    expect(JSON.stringify(commentsLd)).toContain('DiscussionForumPosting')

    const feedResponse = await request.get('/feed.xml')
    expect(feedResponse.status()).toBe(200)
    expect(feedResponse.headers()['content-type']).toContain('application/rss+xml')
    const feed = await feedResponse.text()
    expect(feed).toContain('<rss version="2.0"')
    expect(feed).toMatch(/\/post-1<\/link>/)

    const manifestResponse = await request.get('/manifest.webmanifest')
    expect(manifestResponse.status()).toBe(200)
    expect(await manifestResponse.json()).toMatchObject({ short_name: 'Placeholder' })
  })
})
