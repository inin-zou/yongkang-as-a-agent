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
  const raw = portrait ? h * 0.4 / GRID_H : Math.min(w / GRID_W, h * (reduced ? 0.36 : 0.8) / GRID_H)
  const ratio = dpr > 0 ? dpr : 1
  const device = Math.max(1, Math.floor(raw * ratio + 1e-9))
  return { portrait, scale: device / ratio }
}
