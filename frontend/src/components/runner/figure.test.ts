import { describe, expect, it } from 'vitest'
import { figureMask, GROWTH, type Mask, type RunFrame } from './figure'

const at = (m: Mask, x: number, y: number) => m.px[y * m.w + x]
const accent = (m: Mask) => m.px.filter(p => p === 2).length

describe('figureMask', () => {
  it('rasterises the site mark at 20×28 with an ink head and accent body', () => {
    const m = figureMask(1, 'stride')
    expect([m.w, m.h]).toEqual([20, 28])
    expect(at(m, 11, 3)).toBe(1)
    expect(at(m, 11, 9)).toBe(2)
    expect(at(m, 0, 0)).toBe(0)
  })

  it('scales the grid with the figure', () => {
    expect(figureMask(2, 'stride')).toMatchObject({ w: 40, h: 56 })
    expect(figureMask(2.5, 'stride')).toMatchObject({ w: 50, h: 70 })
  })

  it('changes only the legs between frames', () => {
    const stride = figureMask(1, 'stride')
    for (const frame of ['swap', 'tuck'] as RunFrame[]) {
      const other = figureMask(1, frame)
      expect(Array.from(other.px.slice(0, 16 * 20))).toEqual(Array.from(stride.px.slice(0, 16 * 20)))
      expect(Array.from(other.px)).not.toEqual(Array.from(stride.px))
      expect(Math.abs(accent(other) - accent(stride)) / accent(stride)).toBeLessThanOrEqual(0.2)
    }
  })

  it('memoises masks', () => {
    expect(figureMask(1, 'stride')).toBe(figureMask(1, 'stride'))
  })

  it('grows in four steps from 1999 to 2017', () => {
    expect(GROWTH).toEqual([{ year: 1999, scale: 1 }, { year: 2005, scale: 1.5 }, { year: 2012, scale: 2 }, { year: 2017, scale: 2.5 }])
  })
})
