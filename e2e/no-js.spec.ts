import { expect, test } from '@playwright/test'

/*
 * Runs in the `no-js` project (javaScriptEnabled: false): the feed is real
 * links rendered on the server, reading works completely, and the comment
 * form explains that publishing needs JavaScript.
 */
test.describe('without JavaScript', () => {
  test('the feed expands through real links', async ({ page }) => {
    await page.goto('/')

    const cards = page.locator('#post-feed article')
    await expect(cards).toHaveCount(12)

    await page.getByRole('link', { name: /show more/i }).click()
    await expect(page).toHaveURL(/\/\?page=2$/)
    await expect(cards).toHaveCount(24)
    await expect(page.getByText('Showing 24 of 100 stories')).toBeVisible()

    await page.getByRole('link', { name: /show more/i }).click()
    await expect(page).toHaveURL(/\/\?page=3$/)
    await expect(cards).toHaveCount(36)
  })

  test('deep links and invalid page parameters are handled on the server', async ({ page }) => {
    await page.goto('/?page=9')
    await expect(page.locator('#post-feed article')).toHaveCount(100)
    await expect(page.getByText(/you've reached the end/i)).toBeVisible()

    await page.goto('/?page=abc')
    await expect(page.locator('#post-feed article')).toHaveCount(12)
  })

  test('reading a post and its comments works; the form is disabled and explains why', async ({
    page,
    request,
  }) => {
    await page.goto('/post-1')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

    await page.getByRole('link', { name: /read comments & reply/i }).click()
    await expect(page).toHaveURL(/\/post-1-comments$/)
    await expect(page.locator('main ul > li')).toHaveCount(5)
    await expect(page.getByRole('button', { name: /post comment/i })).toBeDisabled()

    // Browsers parse <noscript> differently when scripting is disabled; assert
    // the server HTML carries the explanation instead of relying on the DOM.
    const html = await (await request.get('/post-1-comments')).text()
    expect(html).toContain('Posting a comment needs JavaScript. Reading the discussion works without it.')
    // The submit button is rendered disabled on the server, before hydration.
    expect(html).toMatch(/<button[^>]*disabled[^>]*>[\s\S]*?Post comment/)
  })

  test('unknown URLs return a 404 status with server-rendered not-found UI', async ({ page }) => {
    const response = await page.goto('/post-999')
    expect(response?.status()).toBe(404)
    await expect(
      page.getByRole('heading', { name: /even placeholders have their limits/i }),
    ).toBeVisible()
  })
})
