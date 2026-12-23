import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

async function expectNoWcagViolations(page: Page) {
  await page.waitForLoadState('networkidle')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()

  const summary = results.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(' ')),
  }))
  expect(summary).toEqual([])
}

test.describe('accessibility (axe, WCAG 2.1 A/AA)', () => {
  test('home feed', async ({ page }) => {
    await page.goto('/')
    await expectNoWcagViolations(page)
  })

  test('expanded home feed', async ({ page }) => {
    await page.goto('/?page=2')
    await expect(page.locator('#post-feed article')).toHaveCount(24)
    await expectNoWcagViolations(page)
  })

  test('post page', async ({ page }) => {
    await page.goto('/post-1')
    await expectNoWcagViolations(page)
  })

  test('comments page, including validation errors', async ({ page }) => {
    await page.goto('/post-2-comments')
    await expectNoWcagViolations(page)

    await page.getByRole('button', { name: /post comment/i }).click()
    await expect(page.getByText('Please enter at least 2 characters.')).toBeVisible()
    await expectNoWcagViolations(page)
  })

  test('dark theme: home, post and comments with validation errors', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('placeholder:theme', 'dark'))

    await page.goto('/')
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
    await expectNoWcagViolations(page)

    await page.goto('/post-1')
    await expectNoWcagViolations(page)

    await page.goto('/post-2-comments')
    await expectNoWcagViolations(page)

    await page.getByRole('button', { name: /post comment/i }).click()
    await expect(page.getByText('Please enter at least 2 characters.')).toBeVisible()
    await expectNoWcagViolations(page)
  })
})
