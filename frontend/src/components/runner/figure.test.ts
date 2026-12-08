import { describe, expect, it } from 'vitest'
import { FIGURE_SIZES, figureMask, figureSprite, GROWTH, RUN_FRAMES, stepForScale, type FigureStep, type Mask, type RunFrame } from './figure'

const STEPS: FigureStep[] = [0, 1, 2, 3]
const FRAMES: RunFrame[] = [...RUN_FRAMES, 'jump', 'stumble']
const count = (m: Mask, p: number) => m.px.filter(v => v === p).length
const centre = (m: Mask, p: number) => {
  let sum = 0, n = 0
  for (let i = 0; i < m.px.length; i++) if (m.px[i] === p) { sum += i % m.w; n++ }
  return sum / n
}

describe('figure sprites', () => {
  it('draws each growth step at 20×28 × the figure scale', () => {
    expect(FIGURE_SIZES).toEqual([[20, 28], [28, 39], [34, 48], [40, 56]])
    expect([1, 1.4, 1.7, 2].map(stepForScale)).toEqual([0, 1, 2, 3])
  })

  it.each(STEPS)('step %i: every frame is the same size with an ink head and a cobalt body', step => {
    const [w, h] = FIGURE_SIZES[step]
    for (const frame of FRAMES) {
      const m = figureSprite(step, frame)
      expect([m.w, m.h], frame).toEqual([w, h])
      expect(count(m, 1), frame).toBeGreaterThan(8)
      expect(count(m, 2), frame).toBeGreaterThan(count(m, 1))
    }
  })

  it.each(STEPS)('step %i: the run cycle is four different drawings with a foot on the ground', step => {
    const runs = RUN_FRAMES.map(f => figureSprite(step, f))
    expect(new Set(runs.map(m => Array.from(m.px).join(''))).size).toBe(4)
    for (const m of runs) expect(Array.from(m.px.slice((m.h - 1) * m.w)).some(p => p > 1)).toBe(true)
  })

  it.each(STEPS)('step %i: faces right — running and stumbling, the head sits ahead of the hips', step => {
    // (In the jump the knees tuck up in front, so it is left out here.)
    for (const frame of FRAMES.filter(f => f !== 'jump')) {
      const m = figureSprite(step, frame)
      // The lower third of the figure (hips and legs) centres behind the head.
      const lower = { ...m, px: m.px.map((p, i) => (i / m.w >= m.h * 0.6 && p > 1 ? 2 : 0)) }
      expect(centre(m, 1), frame).toBeGreaterThan(centre(lower, 2))
    }
  })

  it('gives the adult an idle pose: the site mark, mirrored to face right', () => {
    const idle = figureSprite(3, 'idle')
    expect([idle.w, idle.h]).toEqual([40, 56])
    const at = (x: number, y: number) => idle.px[y * idle.w + x]
    expect(at(18, 6)).toBe(1) // the mark's head (cx 11 of 20), mirrored and doubled
    expect(at(18, 24)).toBe(2) // its body
    expect(at(0, 0)).toBe(0)
  })

  it('memoises masks and looks them up by figure scale', () => {
    expect(figureSprite(2, 'run1')).toBe(figureSprite(2, 'run1'))
    expect(figureMask(1.7, 'jump')).toBe(figureSprite(2, 'jump'))
  })

  it('grows in four steps from 1999 to 2017', () => {
    expect(GROWTH).toEqual([{ year: 1999, scale: 1 }, { year: 2005, scale: 1.5 }, { year: 2012, scale: 2 }, { year: 2017, scale: 2.5 }])
  })
})
