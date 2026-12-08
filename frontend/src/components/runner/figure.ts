// The site's walking figure (DocumentLayout's top-left mark, favicon, share
// card) as pixel masks. Same 20×28 shape; run frames move only the feet.

export type Pixel = 0 | 1 | 2 // empty, ink, accent
export interface Mask { w: number; h: number; px: Uint8Array }
export type RunFrame = 'stride' | 'swap' | 'tuck'

export const GROWTH: readonly { year: number; scale: number }[] = [
  { year: 1999, scale: 1 },
  { year: 2005, scale: 1.5 },
  { year: 2012, scale: 2 },
  { year: 2017, scale: 2.5 },
]

type Point = readonly [number, number]
const HEAD = { cx: 11, cy: 3, rx: 2.5, ry: 3 }
// Absolute form of the mark's body path, m9 7 4 0 3 9-3 1-2-5-1 7 7 7-3 2-6-8-3 8-4-1 5-12 1-6z.
// Indices 6–7 are the front foot, 9–10 the back foot.
const BODY: readonly Point[] = [[9, 7], [13, 7], [16, 16], [13, 17], [11, 12], [10, 19], [17, 26], [14, 28], [8, 20], [5, 28], [1, 27], [6, 15], [7, 9]]
const FEET: Record<RunFrame, readonly [Point, Point, Point, Point]> = {
  stride: [[17, 26], [14, 28], [5, 28], [1, 27]],
  swap: [[13, 26], [10, 28], [8, 28], [4, 27]],
  tuck: [[16, 24], [13, 26], [6, 26], [2, 25]],
}

function bodyFor(frame: RunFrame): Point[] {
  const [f1, f2, b1, b2] = FEET[frame]
  const points = [...BODY]
  points[6] = f1; points[7] = f2; points[9] = b1; points[10] = b2
  return points
}

function inside(points: readonly Point[], x: number, y: number): boolean {
  let hit = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i], [xj, yj] = points[j]
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) hit = !hit
  }
  return hit
}

const cache = new Map<string, Mask>()

export function figureMask(scale: number, frame: RunFrame): Mask {
  const key = `${scale}:${frame}`
  const cached = cache.get(key)
  if (cached) return cached
  const w = Math.ceil(20 * scale), h = Math.ceil(28 * scale)
  const px = new Uint8Array(w * h)
  const body = bodyFor(frame)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Sample the pixel centre in the mark's own 20×28 units.
      const u = (x + 0.5) / scale, v = (y + 0.5) / scale
      const head = ((u - HEAD.cx) / HEAD.rx) ** 2 + ((v - HEAD.cy) / HEAD.ry) ** 2 <= 1
      px[y * w + x] = head ? 1 : inside(body, u, v) ? 2 : 0
    }
  }
  const mask = { w, h, px }
  cache.set(key, mask)
  return mask
}
