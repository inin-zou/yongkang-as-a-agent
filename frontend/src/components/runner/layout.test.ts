import { describe, expect, it } from 'vitest'
import { viewScale } from './layout'

describe('viewScale', () => {
  it('snaps to whole device pixels so every grid pixel is the same width', () => {
    for (const [w, h, dpr] of [[1440, 810, 1], [1440, 810, 2], [390, 844, 3], [844, 390, 3], [1920, 1080, 1.25]]) {
      const { scale } = viewScale(w, h, dpr, false)
      expect(Number.isInteger(Math.round(scale * dpr * 1e6) / 1e6)).toBe(true)
    }
  })

  it('fills the width on a desktop without overflowing it', () => {
    const { scale, portrait } = viewScale(1440, 810, 1, false)
    expect(portrait).toBe(false)
    expect(scale).toBe(2)
    expect(640 * scale).toBeLessThanOrEqual(1440)
  })

  it('uses the portrait layout on phones held upright', () => {
    const { scale, portrait } = viewScale(390, 844, 3, false)
    expect(portrait).toBe(true)
    expect(scale).toBeCloseTo(5 / 3) // 844·0.4/200 = 1.688 → 5 device px per grid px
  })

  it('never drops below one device pixel per grid pixel', () => {
    expect(viewScale(200, 300, 1, false).scale).toBeGreaterThanOrEqual(1)
  })

  it('keeps the reduced-motion frame small and not portrait', () => {
    const { portrait, scale } = viewScale(390, 844, 3, true)
    expect(portrait).toBe(false)
    expect(640 * scale).toBeLessThanOrEqual(390)
  })

  it('gives short phones and landscape phones a bigger whole step', () => {
    expect(viewScale(375, 667, 2, false).scale).toBe(1.5) // portrait: 667·0.45/200 → 3 device px
    const landscape = viewScale(844, 390, 3, false)
    expect(landscape.portrait).toBe(false)
    expect(landscape.scale).toBeCloseTo(4 / 3) // 3.96 → 4, overflowing 844 by 9 px
    expect(640 * landscape.scale).toBeLessThanOrEqual(844 * 1.015)
  })
})
