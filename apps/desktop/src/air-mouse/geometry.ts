export interface Point {
  x: number
  y: number
}

export const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max)

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

/** Maps a normalized camera point into the viewport, expanding around its centre
 * at higher sensitivities and retaining a small edge margin for reachable UI. */
export function mapToViewport(
  point: Point,
  viewport: { height: number; width: number },
  { mirror, sensitivity }: { mirror: boolean; sensitivity: number }
): Point {
  const cameraX = mirror ? 1 - point.x : point.x
  const scaledX = clamp(0.5 + (cameraX - 0.5) * sensitivity, 0, 1)
  const scaledY = clamp(0.5 + (point.y - 0.5) * sensitivity, 0, 1)
  const edge = 4

  return {
    x: clamp(edge + scaledX * Math.max(0, viewport.width - edge * 2), edge, Math.max(edge, viewport.width - edge)),
    y: clamp(edge + scaledY * Math.max(0, viewport.height - edge * 2), edge, Math.max(edge, viewport.height - edge))
  }
}

/** Exponential smoothing: 0 is direct, 0.8 is deliberately steady. */
export function smoothPoint(previous: null | Point, target: Point, smoothing: number): Point {
  if (!previous) {
    return target
  }

  const factor = 1 - clamp(smoothing, 0, 0.95)

  return {
    x: previous.x + (target.x - previous.x) * factor,
    y: previous.y + (target.y - previous.y) * factor
  }
}
