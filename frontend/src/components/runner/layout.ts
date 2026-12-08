import { GRID_H, GRID_W } from './sim'

/**
 * How big to draw the 640×200 scene. The scale is snapped to whole device
 * pixels per grid pixel, so with image-rendering: pixelated every pixel of
 * the art comes out the same width.
 */
export function viewScale(w: number, h: number, dpr: number, reduced: boolean): { portrait: boolean; scale: number } {
  const portrait = w <= 768 && h > w && !reduced
  // Fill the width; leave room above and below for the HUD and the hint.
  // Portrait keeps the figure and landmark visible; outer scenery crops.
  // (45% of the height: on a short phone like 375×667 that is 3 device px, not 2.)
  const raw = portrait ? h * 0.45 / GRID_H : Math.min(w / GRID_W, h * (reduced ? 0.36 : 0.8) / GRID_H)
  const ratio = dpr > 0 ? dpr : 1
  let device = Math.max(1, Math.floor(raw * ratio + 1e-9))
  // A landscape phone (844×390 @3) lands just under a whole step (3.96): take
  // the next one when it overflows the width by at most 1.5%, a few grid
  // pixels of ground and sky at the edges.
  if (!portrait && !reduced && (device + 1) / ratio * GRID_W <= w * 1.015 && (device + 1) / ratio <= h * 0.8 / GRID_H) device++
  return { portrait, scale: device / ratio }
}
