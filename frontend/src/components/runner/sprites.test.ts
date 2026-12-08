import { describe, expect, it } from 'vitest'
import { CLOUD, KNOWLEDGE, LANDMARKS, NOTE, OBSTACLES, TROPHY, type PixelArt } from './sprites'
import { entitySize } from './sim'
import type { ObstacleKind } from './script'

const KINDS: ObstacleKind[] = ['step', 'railing', 'lantern', 'gaokao', 'textbook', 'curve', 'turn', 'bug', 'error', 'lossSpike']
const size = (a: PixelArt) => ({ w: a.rows[0].length, h: a.rows.length })
const all: [string, PixelArt][] = [
  ...Object.entries(LANDMARKS), ['note', NOTE], ['cloud', CLOUD], ...Object.entries(OBSTACLES),
  ...KNOWLEDGE.map((k, i) => [`knowledge${i}`, k] as [string, PixelArt]), ...Object.entries(TROPHY),
]

describe('sprites', () => {
  it.each(all)('%s is a clean rectangle of . # + pixels', (_, art) => {
    expect(art.rows.length).toBeGreaterThan(0)
    for (const row of art.rows) {
      expect(row.length).toBe(art.rows[0].length)
      expect(row).toMatch(/^[.#+]+$/)
    }
    expect(art.rows.join('')).toMatch(/[#+]/)
  })

  it('has a sprite per obstacle, sized like its hitbox at scale 1', () => {
    for (const kind of KINDS) expect(size(OBSTACLES[kind])).toEqual(entitySize(kind, 1))
  })

  it('sizes collectibles like their hitboxes at scale 1', () => {
    expect(KNOWLEDGE.length).toBeGreaterThanOrEqual(4)
    for (const k of KNOWLEDGE) expect(size(k)).toEqual(entitySize('knowledge', 1))
    expect(size(TROPHY.trophyWin)).toEqual(entitySize('trophyWin', 1))
    expect(size(TROPHY.trophy)).toEqual(entitySize('trophy', 1))
  })

  it('keeps landmarks within their bounds', () => {
    const fits = (a: PixelArt, w: number, h: number) => size(a).w <= w && size(a).h <= h
    expect(fits(LANDMARKS.nanjing, 220, 110)).toBe(true)
    expect(fits(LANDMARKS.paris, 90, 140)).toBe(true)
    expect(fits(LANDMARKS.shanghai, 260, 140)).toBe(true)
    for (const city of ['nanjing', 'paris', 'shanghai'] as const) expect(size(LANDMARKS[city]).h).toBeGreaterThanOrEqual(60)
  })

  it('draws a solid win trophy and an outlined grey one', () => {
    const count = (a: PixelArt, c: string) => a.rows.join('').split(c).length - 1
    expect(count(TROPHY.trophyWin, '#')).toBeGreaterThan(count(TROPHY.trophyWin, '+'))
    expect(count(TROPHY.trophy, '+')).toBeGreaterThan(count(TROPHY.trophy, '#'))
  })

  it('redraws the art met at the final scale (2.5×) pixel for pixel, sized like its hitbox there', () => {
    const final: [ObstacleKind | 'knowledge' | 'trophyWin' | 'trophy', PixelArt][] = [
      ...(['gaokao', 'textbook', 'curve', 'turn', 'bug', 'error', 'lossSpike'] as const).map(k => [k, OBSTACLES[k]] as [ObstacleKind, PixelArt]),
      ...KNOWLEDGE.map(k => ['knowledge', k] as ['knowledge', PixelArt]),
      ['trophyWin', TROPHY.trophyWin], ['trophy', TROPHY.trophy],
    ]
    for (const [kind, art] of final) {
      expect(art.hd, kind).toBeDefined()
      const hd = art.hd ?? []
      for (const row of hd) { expect(row.length).toBe(hd[0].length); expect(row).toMatch(/^[.#+]+$/) }
      expect({ w: hd[0].length, h: hd.length }, kind).toEqual(entitySize(kind, 2.5))
    }
  })
})
