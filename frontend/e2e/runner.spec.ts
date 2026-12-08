import { test, expect } from '@playwright/test'

const END_COPY = 'ai research engineer, post-training, agents, music'

// The runner is a lazy chunk: wait until it is on screen before pressing Space.
async function start(page: import('@playwright/test').Page) {
  await expect(page.getByText('press space / tap to run')).toBeVisible()
  await page.keyboard.press('Space')
  await expect(page.getByText('press space / tap to run')).toBeHidden()
}

test.describe('pixel runner intro', () => {
  test('plays to the end card', async ({ page }) => {
    await page.clock.install()
    await page.goto('/')
    await start(page)
    await page.clock.runFor(60_000)
    await expect(page.getByText(END_COPY)).toBeVisible()
    await expect(page.getByRole('link', { name: 'explore my work →' })).toHaveAttribute('href', '/files/soul')
  })

  test('skip shows the end card', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: /skip/ }).click()
    await expect(page.getByText(END_COPY)).toBeVisible()
  })

  test('reduced motion shows the end card without input', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.getByText(END_COPY)).toBeVisible()
  })

  test('plays offline', async ({ page }) => {
    // Only the site API: in dev, Vite also serves modules under /src/lib/api/.
    await page.route(url => url.pathname.startsWith('/api/'), route => route.abort())
    await page.clock.install()
    await page.goto('/')
    await start(page)
    await page.clock.runFor(60_000)
    await expect(page.getByText(END_COPY)).toBeVisible()
  })

  test('resize keeps progress', async ({ page }) => {
    await page.clock.install()
    await page.goto('/')
    await start(page)
    await page.clock.runFor(30_000)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.runFor(100)
    const hud = page.locator('.runner-hud')
    await expect(hud).toContainText('PARIS')
    const year = Number((await hud.textContent())?.match(/\d{4}/)?.[0])
    expect(year).toBeGreaterThanOrEqual(2021)
  })
  test('phone portrait shows the whole start hint', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const hintBox = await page.getByText('press space / tap to run').boundingBox()
    const stageBox = await page.locator('.runner-stage').boundingBox()
    expect(hintBox && stageBox).toBeTruthy()
    expect(hintBox!.y + hintBox!.height).toBeLessThanOrEqual(stageBox!.y + stageBox!.height)
  })
})
