// The run as a fixed script: every visitor sees the same story at the same time.
import { GROWTH } from './figure'

export type City = 'nanjing' | 'paris' | 'shanghai'
export type ObstacleKind = 'step' | 'railing' | 'lantern' | 'gaokao' | 'textbook' | 'curve' | 'turn' | 'bug' | 'error' | 'lossSpike'
export type CollectibleKind = 'knowledge' | 'trophyWin' | 'trophy'
export interface Spawn { t: number; kind: ObstacleKind | CollectibleKind }

// Run seconds. Nanjing 1999→2018, Paris (all of France) 2018→2026, Shanghai 2026.
export const TIMELINE = {
  nanjing: { start: 0, end: 20 },
  tear1: { start: 20, end: 22 },
  paris: { start: 22, end: 42 },
  tear2: { start: 42, end: 44 },
  shanghai: { start: 44, end: 54 },
  arrive: { start: 54, end: 57 },
} as const
export const RUN_END = 57
export const MIN_OBSTACLE_GAP = 0.9

export function yearAt(t: number): number {
  const { nanjing, paris } = TIMELINE
  if (t < nanjing.end) return 1999 + Math.floor(Math.max(0, t)) // 20 one-second years, 1999–2018
  if (t < paris.start) return 2018
  if (t < paris.end) return 2018 + Math.floor((t - paris.start) * 9 / (paris.end - paris.start)) // 2018–2026
  return 2026
}

export function cityAt(t: number): City {
  if (t < (TIMELINE.tear1.start + TIMELINE.tear1.end) / 2) return 'nanjing'
  if (t < (TIMELINE.tear2.start + TIMELINE.tear2.end) / 2) return 'paris'
  return 'shanghai'
}

export function scaleAt(t: number): number {
  const year = yearAt(t)
  let scale = GROWTH[0].scale
  for (const step of GROWTH) if (step.year <= year) scale = step.scale
  return scale
}

// The figure is drawn a little smaller than the world it grows into, so the
// grown-up doesn't dominate the scene (owner's call): world 1/1.5/2/2.5 → figure 1/1.4/1.7/2.
const FIGURE_SCALE: Record<number, number> = { 1: 1, 1.5: 1.4, 2: 1.7, 2.5: 2 }

export function figureScaleAt(t: number): number {
  return FIGURE_SCALE[scaleAt(t)] ?? scaleAt(t)
}

export function inTear(t: number): 0 | 1 | 2 {
  if (t >= TIMELINE.tear1.start && t < TIMELINE.tear1.end) return 1
  if (t >= TIMELINE.tear2.start && t < TIMELINE.tear2.end) return 2
  return 0
}

export function tearProgress(t: number): number {
  const tear = inTear(t)
  if (!tear) return 0
  const { start, end } = tear === 1 ? TIMELINE.tear1 : TIMELINE.tear2
  return (t - start) / (end - start)
}

const s = (t: number, kind: Spawn['kind']): Spawn => ({ t, kind })

export const SCRIPT: readonly Spawn[] = [
  // Nanjing: steps, railings and lanterns by the Qinhuai; knowledge to grab; the 2017 gaokao.
  s(1.5, 'step'), s(2.3, 'knowledge'), s(3.2, 'step'), s(4.0, 'knowledge'), s(5.0, 'railing'), s(5.9, 'knowledge'),
  s(7.0, 'step'), s(7.8, 'knowledge'), s(8.6, 'lantern'), s(9.5, 'knowledge'), s(10.4, 'railing'), s(11.2, 'knowledge'),
  s(12.0, 'step'), s(12.9, 'knowledge'), s(13.8, 'lantern'), s(14.7, 'knowledge'), s(15.6, 'railing'), s(16.3, 'knowledge'),
  s(17.0, 'step'), s(18.4, 'gaokao'), s(19.2, 'knowledge'),
  // Paris: economics, the turn to AI in 2022, then bugs, errors and hackathon trophies.
  s(23.2, 'textbook'), s(24.9, 'curve'), s(26.6, 'textbook'), s(28.3, 'curve'), s(29.7, 'textbook'),
  s(30.89, 'turn'), s(31.7, 'trophyWin'), s(32.5, 'bug'), s(33.3, 'trophy'), s(34.1, 'error'), s(34.9, 'trophyWin'),
  s(35.7, 'bug'), s(36.5, 'trophy'), s(37.3, 'error'), s(38.1, 'trophyWin'), s(38.9, 'bug'), s(39.7, 'trophy'),
  s(40.4, 'error'), s(41.2, 'trophyWin'),
  // Shanghai: just started.
  s(46, 'lossSpike'), s(48.5, 'lossSpike'), s(51, 'lossSpike'),
]
