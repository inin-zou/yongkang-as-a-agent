import { describe, expect, it } from 'vitest'
import { ARRIVE_X, createState, entitySize, FIGURE_X, figureBox, INVULNERABLE_S, MAX_DT, step, STUMBLE_S, type Entity, type RunnerState } from './sim'
import { RUN_END, TIMELINE } from './script'

const DT = 1 / 60
const started = () => step(createState(), DT, { jump: true })
const land = (s: RunnerState) => { while (!s.grounded) step(s, DT, { jump: false }); return s }
const run = (s: RunnerState, seconds: number, jump: (s: RunnerState) => boolean = () => false) => {
  for (let elapsed = 0; elapsed < seconds && !s.done; elapsed += DT) step(s, DT, { jump: jump(s) })
  return s
}
const put = (s: RunnerState, kind: Entity['kind'], x: number, y = 0): Entity => {
  const e: Entity = { id: 999, kind, x, y, ...entitySize(kind, 2.5), taken: false }
  s.entities.push(e)
  return e
}
const OBSTACLE = new Set(['step', 'railing', 'lantern', 'gaokao', 'textbook', 'curve', 'turn', 'bug', 'error', 'lossSpike'])

describe('sim', () => {
  it('does not advance before start', () => {
    const s = createState()
    step(s, 1, { jump: false })
    expect(s.t).toBe(0)
    expect(s.started).toBe(false)
  })

  it('first jump starts the run', () => {
    const s = started()
    expect(s.started).toBe(true)
    expect(s.t).toBeGreaterThan(0)
    expect(s.grounded).toBe(false)
  })

  it('finishes without input', () => {
    const s = run(land(started()), 70)
    expect(s.done).toBe(true)
    expect(s.t).toBeLessThanOrEqual(RUN_END + MAX_DT)
    expect(s.stumbles).toBeGreaterThan(0)
  })

  it('fair jumps: a timely jump clears every obstacle', () => {
    const s = run(land(started()), 70, st => {
      const box = figureBox(st)
      return st.entities.some(e => OBSTACLE.has(e.kind) && e.x + e.w > box.x && e.x - (box.x + box.w) <= st.speed * 0.18)
    })
    expect(s.done).toBe(true)
    expect(s.stumbles).toBe(0)
  })

  it('stumble never ends the run', () => {
    const s = land(started())
    const base = s.speed
    put(s, 'bug', FIGURE_X)
    step(s, DT, { jump: false })
    expect(s.stumbles).toBe(1)
    expect(s.done).toBe(false)
    run(s, STUMBLE_S * 0.9)
    expect(s.speed).toBeLessThan(base)
    put(s, 'bug', FIGURE_X)
    run(s, (INVULNERABLE_S - STUMBLE_S) * 0.5)
    expect(s.stumbles).toBe(1)
  })

  it('ignores jump while airborne', () => {
    const s = land(started())
    step(s, DT, { jump: true })
    const vys: number[] = []
    for (let i = 0; i < 20; i++) { step(s, DT, { jump: true }); vys.push(s.vy) }
    for (let i = 1; i < vys.length; i++) expect(vys[i]).toBeLessThan(vys[i - 1])
  })

  it('clamps a huge dt without skipping an obstacle', () => {
    const s = land(started())
    const t0 = s.t
    put(s, 'bug', FIGURE_X + 10)
    step(s, 5, { jump: false })
    expect(s.t - t0).toBeLessThanOrEqual(MAX_DT + 1e-9)
    expect(s.stumbles).toBe(1)
  })

  it('collects knowledge and trophies', () => {
    const s = land(started())
    put(s, 'knowledge', FIGURE_X + 5, 10)
    step(s, DT, { jump: false })
    expect(s.entities.some(e => e.kind === 'knowledge')).toBe(false) // picked up
    expect('aura' in s).toBe(false)
    put(s, 'trophy', FIGURE_X + 5, 10)
    step(s, DT, { jump: false })
    expect(s.trophies).toBe(1)
  })

  it('sizes the hitbox from the smaller figure', () => {
    const s = run(land(started()), 30)
    expect(figureBox(s).h).toBeCloseTo(28 * 2 * 0.9)
  })

  it('stops in Shanghai', () => {
    const s = run(land(started()), 55.5)
    expect(s.t).toBeGreaterThanOrEqual(55.4)
    expect(s.speed).toBe(0)
    expect(s.grounded).toBe(true)
  })

  it('runs up to the tower and stops there', () => {
    const s = land(started())
    while (s.t < TIMELINE.arrive.start - 0.1) step(s, DT, { jump: false })
    expect(s.x).toBe(FIGURE_X)
    run(s, 1)
    expect(s.x).toBeGreaterThan(FIGURE_X)
    expect(s.x).toBeLessThan(ARRIVE_X)
    let last = s.x
    while (!s.done) { step(s, DT, { jump: false }); expect(s.x).toBeGreaterThanOrEqual(last); last = s.x }
    expect(s.x).toBe(ARRIVE_X)
    expect(s.frame).toBe('idle')
  })

  it('picks run, jump and stumble frames', () => {
    const s = started()
    expect(s.frame).toBe('jump')
    land(s)
    const seen = new Set<string>()
    for (let i = 0; i < 30; i++) { step(s, DT, { jump: false }); seen.add(s.frame) }
    expect([...seen].sort()).toEqual(['run1', 'run2', 'run3', 'run4'])
    put(s, 'bug', s.x + 12)
    step(s, DT, { jump: false })
    expect(s.frame).toBe('stumble')
  })
})
