import { describe, expect, it } from 'vitest'
import { cityAt, figureScaleAt, inTear, MIN_OBSTACLE_GAP, RUN_END, scaleAt, SCRIPT, tearProgress, TIMELINE, yearAt, type Spawn } from './script'

const COLLECTIBLES = new Set(['knowledge', 'trophyWin', 'trophy'])
const obstacles = SCRIPT.filter(s => !COLLECTIBLES.has(s.kind))
const firstT = (year: number) => { let t = 0; while (yearAt(t) < year) t += 0.01; return t }
const of = (kind: Spawn['kind']) => SCRIPT.filter(s => s.kind === kind)

describe('timeline', () => {
  it('keeps the agreed windows', () => {
    expect(TIMELINE).toEqual({
      nanjing: { start: 0, end: 20 }, tear1: { start: 20, end: 22 }, paris: { start: 22, end: 42 },
      tear2: { start: 42, end: 44 }, shanghai: { start: 44, end: 54 }, arrive: { start: 54, end: 57 },
    })
    expect(RUN_END).toBe(57)
  })

  it('maps run time to years', () => {
    expect([0, 19.99, 21, 22, 41.99, 50].map(yearAt)).toEqual([1999, 2018, 2018, 2018, 2026, 2026])
  })

  it('maps run time to cities, switching mid-tear', () => {
    expect([10, 20.9, 21, 30, 42.9, 43, 50].map(cityAt)).toEqual(['nanjing', 'nanjing', 'paris', 'paris', 'paris', 'shanghai', 'shanghai'])
  })

  it('grows the figure by year', () => {
    expect([2004, 2005, 2012, 2017].map(y => scaleAt(firstT(y)))).toEqual([1, 1.5, 2, 2.5])
    expect(scaleAt(40)).toBe(2.5)
  })

  it('draws the grown figure smaller than the world scale', () => {
    expect([2004, 2005, 2012, 2017].map(y => figureScaleAt(firstT(y)))).toEqual([1, 1.4, 1.7, 2])
    expect(figureScaleAt(50)).toBe(2)
  })

  it('reports tears and their progress', () => {
    expect([10, 21, 43, 50].map(inTear)).toEqual([0, 1, 2, 0])
    expect(tearProgress(21)).toBeCloseTo(0.5)
    expect(tearProgress(10)).toBe(0)
  })
})

describe('SCRIPT', () => {
  it('is sorted and stays out of tears and the ending', () => {
    expect(SCRIPT.map(s => s.t)).toEqual([...SCRIPT.map(s => s.t)].sort((a, b) => a - b))
    for (const s of SCRIPT) {
      expect(inTear(s.t)).toBe(0)
      expect(s.t).toBeLessThan(54)
    }
  })

  it('has one gaokao in 2017 and one turn in 2022', () => {
    expect(of('gaokao').map(s => yearAt(s.t))).toEqual([2017])
    expect(of('turn').map(s => yearAt(s.t))).toEqual([2022])
  })

  it('places knowledge in Nanjing and a few trophies in Paris after the turn', () => {
    expect(of('knowledge').length).toBeGreaterThanOrEqual(8)
    for (const s of of('knowledge')) expect(cityAt(s.t)).toBe('nanjing')
    const trophies = [...of('trophyWin'), ...of('trophy')]
    expect(trophies.length).toBeGreaterThanOrEqual(6)
    expect(trophies.length).toBeLessThanOrEqual(8)
    expect(of('trophyWin').length).toBeGreaterThanOrEqual(2)
    expect(of('trophy').length).toBeGreaterThanOrEqual(2)
    for (const s of trophies) {
      expect(cityAt(s.t)).toBe('paris')
      expect(yearAt(s.t)).toBeGreaterThanOrEqual(2022)
    }
  })

  it('keeps Shanghai nearly empty', () => {
    const shanghai = SCRIPT.filter(s => cityAt(s.t) === 'shanghai')
    expect(shanghai.every(s => s.kind === 'lossSpike')).toBe(true)
    expect(shanghai.length).toBeLessThanOrEqual(3)
  })

  it('uses each city’s own obstacles', () => {
    for (const s of obstacles) {
      const city = cityAt(s.t)
      if (city === 'nanjing') expect(['step', 'railing', 'lantern', 'gaokao']).toContain(s.kind)
      if (city === 'paris') expect(yearAt(s.t) < 2022 ? ['textbook', 'curve'] : ['turn', 'bug', 'error']).toContain(s.kind)
    }
  })

  it('spaces obstacles fairly', () => {
    for (let i = 1; i < obstacles.length; i++) expect(obstacles[i].t - obstacles[i - 1].t).toBeGreaterThanOrEqual(MIN_OBSTACLE_GAP)
  })
})
