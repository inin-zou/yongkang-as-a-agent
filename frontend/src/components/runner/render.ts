import { figureMask, type RunFrame } from './figure'
import { cityAt, figureScaleAt, inTear, tearProgress, type City } from './script'
import { ARRIVE_X, FIGURE_X, GRID_H, GRID_W, GROUND_Y, type Entity, type RunnerState } from './sim'
import { CLOUD, KNOWLEDGE, LANDMARKS, NOTE, OBSTACLES, PEARL_X, TROPHY, type PixelArt } from './sprites'

export type Layer =
  | { kind: 'paper' }
  | { kind: 'cloud'; x: number; y: number }
  | { kind: 'landmark'; city: City; x: number; y: number }
  | { kind: 'note'; x: number; y: number }
  | { kind: 'tear'; progress: number; from: City; to: City; narrow: boolean }
  | { kind: 'ground'; offset: number }
  | { kind: 'entity'; entity: Entity }
  | { kind: 'figure'; scale: number; frame: RunFrame; x: number; y: number; blink: boolean; levelUp: boolean; aura: number }

const INK = '#171717'
const MUTED = '#68675f' // --color-ink-muted in document.css
const ACCENT = '#244CB3'
const ACCENT_SHADE = '#1A3A8F' // the figure's far arm and leg
const PAPER = '#FAF9F6'
// The background is set back in two light greys: landmarks, then clouds.
const BACK = { '#': '#AEACA3', '+': '#D3D1C8' } as const
const FORE = { '#': INK, '+': MUTED } as const
const CLOUDS = { '#': '#CFCDC4', '+': '#CFCDC4' } as const
type Palette = Readonly<Record<'#' | '+', string>>

// Landmarks stand on the far bank, behind the ground the figure runs on, and
// to the right of the figure so the run reads in front of them.
const FAR_BANK = GROUND_Y - 10
const PEARL_CENTRE = ARRIVE_X + 66 // the figure stops at the tower's foot, the tower clear to its right
const LANDMARK_LEFT: Record<City, number> = { nanjing: 372, paris: 438, shanghai: PEARL_CENTRE - PEARL_X }
// Phone portrait only shows ~230 grid pixels from just left of the figure:
// every landmark comes in, and the Oriental Pearl Tower stands at x 220.
// There the figure's run to the tower is drawn over the shorter distance
// (see figureDrawX), so it still stops at the tower's foot.
export const NARROW_PEARL_CENTRE = 220
const NARROW_ARRIVE_X = NARROW_PEARL_CENTRE - (PEARL_CENTRE - ARRIVE_X)
const NARROW_LEFT: Record<City, number> = { nanjing: 136, paris: 168, shanghai: NARROW_PEARL_CENTRE - PEARL_X }

/** Where the figure is drawn: the sim's x, or in the narrow layout the same run-in progress toward the nearer tower. */
export function figureDrawX(x: number, narrow: boolean): number {
  if (!narrow) return x
  return FIGURE_X + (x - FIGURE_X) * (NARROW_ARRIVE_X - FIGURE_X) / (ARRIVE_X - FIGURE_X)
}
function landmark(city: City, narrow = false): Extract<Layer, { kind: 'landmark' }> {
  return { kind: 'landmark', city, x: (narrow ? NARROW_LEFT : LANDMARK_LEFT)[city], y: FAR_BANK - LANDMARKS[city].rows.length }
}

/** The scene's layers, back to front. `narrow`: laid out for the phone-portrait crop. */
export function layersFor(s: RunnerState, narrow = false): Layer[] {
  const city = cityAt(s.t)
  const tear = inTear(s.t)
  const layers: Layer[] = [{ kind: 'paper' }]
  for (let i = 0; i < 4; i++) {
    layers.push({ kind: 'cloud', x: ((110 + i * 180 - s.t * 3) % (GRID_W + 80) + GRID_W + 80) % (GRID_W + 80) - 40, y: 12 + (i % 2) * 16 })
  }
  if (tear) layers.push({ kind: 'tear', progress: tearProgress(s.t), from: tear === 1 ? 'nanjing' : 'paris', to: tear === 1 ? 'paris' : 'shanghai', narrow })
  else {
    const place = landmark(city, narrow)
    layers.push(place)
    if (city === 'paris') layers.push({ kind: 'note', x: place.x + LANDMARKS.paris.rows[0].length + 6, y: place.y + 44 })
  }
  layers.push({ kind: 'ground', offset: s.distance })
  for (const entity of s.entities) if (!entity.taken) layers.push({ kind: 'entity', entity })
  layers.push({ kind: 'figure', scale: figureScaleAt(s.t), frame: s.frame, x: figureDrawX(s.x, narrow), y: s.y, blink: s.t < s.stumbleUntil,
    levelUp: figureScaleAt(s.t) !== figureScaleAt(Math.max(0, s.t - 0.3)), aura: s.aura })
  return layers
}

const sprites = new WeakMap<readonly string[], Map<Palette, HTMLCanvasElement>>()
const figures = new Map<string, HTMLCanvasElement>()
function raster(w: number, h: number, colorAt: (x: number, y: number) => string | undefined): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const color = colorAt(x, y)
      if (color) { ctx.fillStyle = color; ctx.fillRect(x, y, 1, 1) }
    }
  }
  return canvas
}
function sprite(rows: readonly string[], palette: Palette): HTMLCanvasElement {
  let byPalette = sprites.get(rows)
  if (!byPalette) sprites.set(rows, byPalette = new Map())
  let canvas = byPalette.get(palette)
  if (!canvas) {
    canvas = raster(rows[0].length, rows.length, (x, y) => palette[rows[y][x] as '#' | '+'])
    byPalette.set(palette, canvas)
  }
  return canvas
}
function paint(ctx: CanvasRenderingContext2D, rows: readonly string[], palette: Palette, x: number, y: number) {
  ctx.drawImage(sprite(rows, palette), Math.round(x), Math.round(y))
}
/**
 * Draws an entity's art standing on the bottom centre of its hitbox: the hd art
 * 1:1 from scale 2 up (at 2 it overhangs the box by a pixel or two, which only
 * forgives), else the scale-1 art by a whole factor.
 */
function paintEntity(ctx: CanvasRenderingContext2D, art: PixelArt, x: number, y: number, w: number, h: number) {
  if (art.hd && art.hd[0].length <= w * 1.25 + 1) {
    paint(ctx, art.hd, FORE, x + (w - art.hd[0].length) / 2, y + h - art.hd.length)
    return
  }
  const k = Math.max(1, Math.round(w / art.rows[0].length))
  const aw = art.rows[0].length * k, ah = art.rows.length * k
  ctx.drawImage(sprite(art.rows, FORE), Math.round(x + (w - aw) / 2), Math.round(y + h - ah), aw, ah)
}
function ease(p: number): number { return p * p * (3 - 2 * p) }
const TEAR_BAND = 6
const extents = new WeakMap<readonly string[], [number, number][]>()
/** Left and right ink of each horizontal band of an art. */
function bandExtents(rows: readonly string[]): [number, number][] {
  let bands = extents.get(rows)
  if (!bands) {
    bands = []
    for (let top = 0; top < rows.length; top += TEAR_BAND) {
      let l = Infinity, r = -1
      for (const row of rows.slice(top, top + TEAR_BAND)) {
        const a = row.search(/[#+]/), b = Math.max(row.lastIndexOf('#'), row.lastIndexOf('+'))
        if (a >= 0) { l = Math.min(l, a); r = Math.max(r, b) }
      }
      bands.push(r < 0 ? [0, -1] : [l, r])
    }
    extents.set(rows, bands)
  }
  return bands
}
/**
 * City change, after the intro's pixel split: the landmark cuts into
 * horizontal bands that slide apart in alternate directions and flatten into
 * thin rules; the next landmark's rules open back into bands and slide home.
 */
function drawTear(ctx: CanvasRenderingContext2D, { progress, from, to, narrow }: Extract<Layer, { kind: 'tear' }>) {
  const city = progress < 0.5 ? from : to
  const place = landmark(city, narrow)
  const rows = LANDMARKS[city].rows
  const art = sprite(rows, BACK)
  const w = rows[0].length, h = rows.length
  const phase = progress < 0.5 ? progress * 2 : (1 - progress) * 2 // 0 at rest, 1 fully torn
  bandExtents(rows).forEach(([l, r], i) => {
    if (r < 0) return
    const top = i * TEAR_BAND, bh = Math.min(TEAR_BAND, h - top)
    // The top of the landmark goes first, the base last.
    const delay = 0.35 * top / h
    const e = ease(Math.min(1, Math.max(0, (phase - (0.35 - delay)) / 0.65)))
    const shift = Math.round((i % 2 ? 1 : -1) * e * (28 + (i * 37) % 36))
    if (e < 0.55) {
      // Still a band of the picture, sliding sideways.
      ctx.drawImage(art, 0, top, w, bh, place.x + shift, place.y + top, w, bh)
    } else {
      // Flattened into a rule that keeps the band's width, then thins out.
      ctx.fillStyle = BACK[e < 0.8 ? '#' : '+']
      const grow = Math.round((r - l) * 0.3 * (e - 0.55))
      ctx.fillRect(place.x + l - grow + shift, place.y + top + Math.floor(bh / 2), r - l + 1 + grow * 2, 1)
    }
  })
}
function drawFigure(ctx: CanvasRenderingContext2D, layer: Extract<Layer, { kind: 'figure' }>) {
  const { scale, frame, aura, blink, levelUp } = layer
  const mask = figureMask(scale, frame)
  const key = `${scale}:${frame}:${levelUp}`
  let canvas = figures.get(key)
  if (!canvas) {
    canvas = raster(mask.w, mask.h, (x, y) => {
      const pixel = mask.px[y * mask.w + x]
      return pixel === 1 ? INK : pixel >= 2 ? (levelUp && (x + y) % 3 ? '#ffffff' : pixel === 2 ? ACCENT : ACCENT_SHADE) : undefined
    })
    figures.set(key, canvas)
  }
  const top = Math.round(GROUND_Y - layer.y - mask.h)
  ctx.save()
  if (aura > 0 || levelUp) {
    ctx.fillStyle = ACCENT
    for (let ring = 0; ring < 3; ring++) {
      ctx.globalAlpha = levelUp ? 0.5 / (ring + 1) : aura * 0.24 / (ring + 1)
      for (let i = 0; i < 28; i++) {
        const angle = i * Math.PI * 2 / 28
        ctx.fillRect(Math.round(layer.x + mask.w / 2 + Math.cos(angle) * (mask.w / 2 + 4 + ring * 3)),
          Math.round(top + mask.h / 2 + Math.sin(angle) * (mask.h / 2 + 3 + ring * 3)), 2, 2)
      }
    }
  }
  ctx.globalAlpha = blink ? 0.55 : 1
  ctx.drawImage(canvas, Math.round(layer.x), top)
  ctx.restore()
}

export function drawLayers(ctx: CanvasRenderingContext2D, layers: Layer[]): void {
  ctx.imageSmoothingEnabled = false
  for (const layer of layers) {
    switch (layer.kind) {
      case 'paper':
        ctx.fillStyle = PAPER
        ctx.fillRect(0, 0, GRID_W, GRID_H)
        break
      case 'cloud': paint(ctx, CLOUD.rows, CLOUDS, layer.x, layer.y); break
      case 'landmark': paint(ctx, LANDMARKS[layer.city].rows, BACK, layer.x, layer.y); break
      case 'note': paint(ctx, NOTE.rows, BACK, layer.x, layer.y); break
      case 'tear': drawTear(ctx, layer); break
      case 'ground':
        ctx.fillStyle = MUTED
        ctx.fillRect(0, GROUND_Y, GRID_W, 1)
        for (let i = 0; i < 30; i++) {
          const x = ((i * 47 - layer.offset) % GRID_W + GRID_W) % GRID_W
          ctx.fillRect(Math.round(x), GROUND_Y + 5 + (i * 7) % 21, i % 3 + 1, 1)
        }
        break
      case 'entity': {
        const e = layer.entity
        const art = e.kind === 'knowledge' ? KNOWLEDGE[((e.id % KNOWLEDGE.length) + KNOWLEDGE.length) % KNOWLEDGE.length]
          : e.kind === 'trophy' || e.kind === 'trophyWin' ? TROPHY[e.kind] : OBSTACLES[e.kind]
        paintEntity(ctx, art, e.x, GROUND_Y - e.y - e.h, e.w, e.h)
        break
      }
      case 'figure': drawFigure(ctx, layer); break
    }
  }
}

export function drawStatic(ctx: CanvasRenderingContext2D): void {
  const left: Record<City, number> = { nanjing: 6, paris: 236, shanghai: 330 }
  drawLayers(ctx, [
    { kind: 'paper' },
    ...(['nanjing', 'paris', 'shanghai'] as const).map((city): Layer => ({ kind: 'landmark', city, x: left[city], y: FAR_BANK - LANDMARKS[city].rows.length })),
    { kind: 'ground', offset: 0 },
    { kind: 'figure', scale: 2, frame: 'idle', x: left.shanghai + PEARL_X - 56, y: 0, blink: false, levelUp: false, aura: 0 },
  ])
}
