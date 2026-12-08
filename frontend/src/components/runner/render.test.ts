import { describe, expect, it } from 'vitest'
import { figureDrawX, layersFor, NARROW_PEARL_CENTRE, type Layer } from './render'
import { ARRIVE_X, createState, FIGURE_X, type RunnerState } from './sim'
import { LANDMARKS, PEARL_X } from './sprites'

const at = (t: number, patch: Partial<RunnerState> = {}): RunnerState => ({ ...createState(), started: true, t, ...patch })
const kinds = (layers: Layer[]) => layers.map(l => l.kind)
const landmark = (layers: Layer[]) => layers.find(l => l.kind === 'landmark') as Extract<Layer, { kind: 'landmark' }> | undefined
const figure = (layers: Layer[]) => layers[layers.length - 1] as Extract<Layer, { kind: 'figure' }>

describe('layersFor', () => {
  it('shows Nanjing without the music note', () => {
    const layers = layersFor(at(10))
    expect(landmark(layers)?.city).toBe('nanjing')
    expect(kinds(layers)).not.toContain('note')
  })

  it('shows the Eiffel Tower with its music note', () => {
    const layers = layersFor(at(30))
    expect(landmark(layers)?.city).toBe('paris')
    expect(kinds(layers)).toContain('note')
  })

  it('shows Shanghai', () => {
    expect(landmark(layersFor(at(50)))?.city).toBe('shanghai')
  })

  it('tears between cities', () => {
    const tears = layersFor(at(21)).filter(l => l.kind === 'tear')
    expect(tears).toHaveLength(1)
    const tear = tears[0] as Extract<Layer, { kind: 'tear' }>
    expect(tear.progress).toBeGreaterThan(0)
    expect(tear.progress).toBeLessThan(1)
    expect([tear.from, tear.to]).toEqual(['nanjing', 'paris'])
  })

  it('draws paper first and the figure last', () => {
    const layers = layersFor(at(30))
    expect(layers[0].kind).toBe('paper')
    expect(figure(layers).kind).toBe('figure')
  })

  it('blinks the figure while it stumbles', () => {
    expect(figure(layersFor(at(30, { stumbleUntil: 30.4 }))).blink).toBe(true)
    expect(figure(layersFor(at(30))).blink).toBe(false)
  })

  it('flags a level-up for 0.3 s after the figure grows', () => {
    expect(figure(layersFor(at(6.1))).levelUp).toBe(true) // 2005: 1× → 1.5×
    expect(figure(layersFor(at(6.5))).levelUp).toBe(false)
    expect(figure(layersFor(at(3))).levelUp).toBe(false)
    expect(figure(layersFor(at(6.1))).scale).toBe(1.4)
    expect(figure(layersFor(at(30))).scale).toBe(2)
  })

  it('brings every landmark into the phone-portrait crop, Shanghai included', () => {
    // Portrait shows roughly grid x 40–270 (390×844).
    for (const t of [10, 30, 50]) {
      const place = landmark(layersFor(at(t), true))!
      expect(place.x, String(t)).toBeGreaterThanOrEqual(100)
      expect(place.x, String(t)).toBeLessThan(200)
    }
    const shanghai = landmark(layersFor(at(50), true))!
    expect(shanghai.x + PEARL_X).toBe(NARROW_PEARL_CENTRE)
    expect(shanghai.y + LANDMARKS.shanghai.rows.length).toBeLessThanOrEqual(170)
  })

  it('in portrait the figure still runs in and stops at the tower\'s foot', () => {
    expect(figureDrawX(FIGURE_X, true)).toBe(FIGURE_X)
    const stop = figureDrawX(ARRIVE_X, true)
    const wide = landmark(layersFor(at(50)))!
    // Same gap to the tower as on a wide screen.
    expect(NARROW_PEARL_CENTRE - stop).toBeCloseTo(wide.x + PEARL_X - ARRIVE_X)
    expect(figure(layersFor(at(56, { x: ARRIVE_X }), true)).x).toBeCloseTo(stop)
    expect(figure(layersFor(at(56, { x: ARRIVE_X }))).x).toBe(ARRIVE_X)
  })

  it('draws the figure without an aura', () => {
    const f = figure(layersFor(at(30)))
    expect('aura' in f).toBe(false)
  })
})
