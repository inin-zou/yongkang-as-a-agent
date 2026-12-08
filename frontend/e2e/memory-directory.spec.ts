import { test, expect, type Page } from '@playwright/test'

// MEMORY.md's directory lists one entry per writing category, from the posts
// API (archived posts excluded). The API is mocked so the test doesn't depend
// on what's in the database.
const post = (category: string, slug: string, archived = false) => ({
  id: slug, slug, title: slug, content: '<p>x</p>', preview: 'x', category, archived, publishedAt: '2026-01-01T00:00:00Z',
})
const POSTS = [
  post('hackathon', 'a'), post('technical', 'b'), post('research', 'c'), post('technical', 'd'), post('retired', 'e', true),
]

async function mockPosts(page: Page) {
  await page.route(url => url.pathname === '/api/posts', route => route.fulfill({ json: POSTS }))
}
const directory = (page: Page) => page.getByRole('navigation', { name: 'Directory' })

test.describe('MEMORY.md directory', () => {
  test('lists each writing category once, without archived ones', async ({ page }) => {
    await mockPosts(page)
    await page.goto('/files/memory')
    const dir = directory(page)
    for (const category of ['hackathon', 'technical', 'research']) {
      await expect(dir.getByRole('link', { name: category, exact: true })).toHaveAttribute('href', `/files/memory/${category}`)
    }
    await expect(dir.getByRole('link', { name: 'technical', exact: true })).toHaveCount(1)
    await expect(dir.getByRole('link', { name: 'retired', exact: true })).toHaveCount(0)
  })

  test('opens a category and marks it current', async ({ page }) => {
    await mockPosts(page)
    await page.goto('/files/memory')
    await directory(page).getByRole('link', { name: 'technical', exact: true }).click()
    await expect(page).toHaveURL(/\/files\/memory\/technical$/)
    await expect(directory(page).getByRole('link', { name: 'technical', exact: true })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByText('MEMORY.md / technical')).toBeVisible()
  })

  test('shows the categories only under MEMORY.md', async ({ page }) => {
    await mockPosts(page)
    await page.goto('/files/soul')
    await expect(directory(page).getByRole('link', { name: 'MEMORY.md' })).toBeVisible()
    await expect(directory(page).getByRole('link', { name: 'technical', exact: true })).toHaveCount(0)
  })
})
