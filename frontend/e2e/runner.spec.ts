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

  test('phone portrait keeps the Oriental Pearl Tower in view through Shanghai and stops at its foot', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.clock.install()
    await page.goto('/')
    await start(page)
    // Grid column of the tower in the narrow layout (render.ts NARROW_PEARL_CENTRE)
    // and whether the canvas has the tower's grey there, in screen terms.
    const tower = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      const column = 220
      const rect = canvas.getBoundingClientRect()
      const x = rect.left + column * rect.width / canvas.width
      const data = canvas.getContext('2d')!.getImageData(column, 0, 1, 170).data
      let grey = 0
      for (let i = 0; i < data.length; i += 4) if (data[i] === 0xAE && data[i + 1] === 0xAC && data[i + 2] === 0xA3) grey++
      return { x, grey, width: window.innerWidth }
    })
    let now = 0
    for (const t of [45_000, 50_000, 53_000]) {
      await page.clock.runFor(t - now)
      now = t
      const { x, grey, width } = await tower()
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(width)
      expect(grey).toBeGreaterThan(20)
    }
    await page.clock.runFor(3_500) // t ≈ 56.5: stopped at the tower, before the end card
    const figure = await page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => {
      // Right-most cobalt pixel on the figure's rows (grid y 114–169).
      const data = canvas.getContext('2d')!.getImageData(0, 114, canvas.width, 56).data
      let right = -1
      for (let i = 0; i < data.length; i += 4) if (data[i] === 0x24 && data[i + 1] === 0x4C && data[i + 2] === 0xB3) right = Math.max(right, (i / 4) % canvas.width)
      return right
    })
    expect(figure).toBeGreaterThan(150)
    expect(figure).toBeLessThan(220)
  })
})
