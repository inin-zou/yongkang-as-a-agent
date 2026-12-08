// Fixed-step runner simulation. Pure and DOM-free: the shell feeds it time and
// a jump flag; a hit makes the figure stumble, never ends the run.
import { RUN_FRAMES, type RunFrame } from './figure'
import { figureScaleAt, RUN_END, scaleAt, SCRIPT, TIMELINE, type CollectibleKind, type ObstacleKind } from './script'

export const GRID_W = 640
export const GRID_H = 200
export const GROUND_Y = 170
export const FIGURE_X = 72
export const MAX_DT = 0.25
export const FIXED_DT = 1 / 120
export const STUMBLE_S = 0.6
export const INVULNERABLE_S = 1
export const BASE_SPEED = 300 // px/s
/** Where the figure stops in Shanghai: just in front of the Oriental Pearl Tower. */
export const ARRIVE_X = 404
const ARRIVE_BRAKE = 600 // px/s², the figure's slow-down into its stop

// Jump: apex and gravity grow with the figure so air time stays ~0.55 s.
const APEX_PER_SCALE = 22
const AIR_TIME = 0.55
const STRIDE_PX = 22 // ground per run frame: a four-frame stride every ~0.3 s

export interface Entity { id: number; kind: ObstacleKind | CollectibleKind; x: number; y: number; w: number; h: number; taken: boolean }
export interface RunnerState {
  t: number; started: boolean; done: boolean
  /** The figure's left edge. FIGURE_X for the whole run; in the arrive window it runs on to ARRIVE_X. */
  x: number; y: number; vy: number; grounded: boolean
  speed: number; stumbleUntil: number; invulnerableUntil: number; stumbles: number
  aura: number; trophies: number; frame: RunFrame
  entities: Entity[]; nextSpawn: number; distance: number
}

// Sizes in the mark's units (scale 1); multiplied by the figure's scale at spawn.
const SIZE: Record<ObstacleKind | CollectibleKind, readonly [number, number]> = {
  step: [10, 6], railing: [14, 9], lantern: [6, 10], gaokao: [14, 16],
  textbook: [12, 8], curve: [14, 10], turn: [14, 12], bug: [10, 8], error: [12, 9], lossSpike: [8, 14],
  knowledge: [8, 8], trophyWin: [8, 9], trophy: [8, 9],
}
const COLLECTIBLE = new Set<string>(['knowledge', 'trophyWin', 'trophy'])

export function entitySize(kind: ObstacleKind | CollectibleKind, scale: number): { w: number; h: number } {
  const [w, h] = SIZE[kind]
  return { w: Math.round(w * scale), h: Math.round(h * scale) }
}

export function createState(): RunnerState {
  return {
    t: 0, started: false, done: false, x: FIGURE_X, y: 0, vy: 0, grounded: true,
    speed: BASE_SPEED, stumbleUntil: 0, invulnerableUntil: 0, stumbles: 0,
    aura: 0, trophies: 0, frame: 'run1', entities: [], nextSpawn: 0, distance: 0,
  }
}

/** The figure's forgiving hitbox: the middle half of its width, 90% of its height. */
export function figureBox(s: RunnerState): { x: number; y: number; w: number; h: number } {
  const scale = figureScaleAt(s.t)
  const w = 20 * scale, h = 28 * scale
  return { x: s.x + w * 0.25, y: s.y, w: w * 0.5, h: h * 0.9 }
}

function physics(scale: number) {
  const apex = APEX_PER_SCALE * scale
  const g = 8 * apex / AIR_TIME ** 2
  return { g, v0: g * AIR_TIME / 2 }
}

function speedAt(s: RunnerState): number {
  const ending = TIMELINE.arrive.start
  const base = s.t < ending ? BASE_SPEED : Math.max(0, BASE_SPEED * (1 - (s.t - ending)))
  return s.t < s.stumbleUntil ? base / 2 : base
}

// Arriving: as the ground slows to a stop the figure keeps its pace on screen,
// then brakes into ARRIVE_X.
function arriveSpeed(s: RunnerState): number {
  const since = s.t - TIMELINE.arrive.start
  if (since <= 0) return 0
  const left = ARRIVE_X - s.x
  return left <= 0 ? 0 : Math.min(BASE_SPEED * Math.min(1, since), Math.sqrt(2 * ARRIVE_BRAKE * left))
}

function jump(s: RunnerState) {
  if (!s.grounded) return
  s.vy = physics(scaleAt(s.t)).v0
  s.grounded = false
}

let nextId = 1

function tick(s: RunnerState, dt: number) {
  s.t += dt
  s.speed = speedAt(s)
  s.distance += s.speed * dt
  const vx = arriveSpeed(s)
  s.x = Math.min(ARRIVE_X, s.x + vx * dt)

  while (s.nextSpawn < SCRIPT.length && SCRIPT[s.nextSpawn].t <= s.t) {
    const { kind } = SCRIPT[s.nextSpawn++]
    const scale = scaleAt(s.t)
    // Collectibles float just above the figure's head: a jump reaches them.
    const y = COLLECTIBLE.has(kind) ? Math.round(28 * figureScaleAt(s.t) * 1.05) : 0
    s.entities.push({ id: nextId++, kind, x: GRID_W, y, ...entitySize(kind, scale), taken: false })
  }

  if (!s.grounded) {
    const { g } = physics(scaleAt(s.t))
    s.vy -= g * dt
    s.y += s.vy * dt
    if (s.y <= 0) { s.y = 0; s.vy = 0; s.grounded = true }
  }

  for (const e of s.entities) e.x -= s.speed * dt
  s.entities = s.entities.filter(e => e.x + e.w > 0 && !e.taken)

  const box = figureBox(s)
  for (const e of s.entities) {
    const hit = e.x < box.x + box.w && e.x + e.w > box.x && e.y < box.y + box.h && e.y + e.h > box.y
    if (!hit) continue
    if (COLLECTIBLE.has(e.kind)) {
      e.taken = true
      if (e.kind === 'knowledge') s.aura = Math.min(1, Math.round((s.aura + 0.1) * 10) / 10)
      else s.trophies++
    } else if (s.t >= s.invulnerableUntil) {
      s.stumbles++
      s.stumbleUntil = s.t + STUMBLE_S
      s.invulnerableUntil = s.t + INVULNERABLE_S
      s.speed = speedAt(s)
    }
  }
  s.entities = s.entities.filter(e => !e.taken)

  const stride = s.distance + s.x - FIGURE_X
  s.frame = s.speed === 0 && vx === 0 && s.x >= ARRIVE_X ? 'idle'
    : !s.grounded ? 'jump'
    : s.t < s.stumbleUntil ? 'stumble'
    : RUN_FRAMES[Math.floor(stride / STRIDE_PX) % RUN_FRAMES.length]
  if (s.t >= RUN_END) s.done = true
}

export function step(s: RunnerState, dt: number, input: { jump: boolean }): RunnerState {
  if (s.done) return s
  if (!s.started) {
    if (!input.jump) return s
    s.started = true
  }
  if (input.jump) jump(s)
  let left = Math.min(Math.max(dt, 0), MAX_DT)
  while (left > 1e-9 && !s.done) {
    const d = Math.min(FIXED_DT, left)
    tick(s, d)
    left -= d
  }
  return s
}
