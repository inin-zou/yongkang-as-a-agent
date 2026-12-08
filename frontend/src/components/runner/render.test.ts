import { describe, expect, it } from 'vitest'
import { layersFor, type Layer } from './render'
import { createState, type RunnerState } from './sim'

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
})
