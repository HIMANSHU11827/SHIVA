import { describe, expect, it } from 'vitest'

import { mapToViewport, smoothPoint } from './geometry'

describe('air-mouse geometry', () => {
  it('mirrors the camera x coordinate while preserving y', () => {
    const point = mapToViewport({ x: 0.2, y: 0.75 }, { height: 100, width: 200 }, { mirror: true, sensitivity: 1 })
    expect(point.x).toBeCloseTo(157.6)
    expect(point.y).toBeCloseTo(73)
  })

  it('smooths a point toward the current landmark', () => {
    expect(smoothPoint({ x: 0, y: 0 }, { x: 100, y: 50 }, 0.4)).toEqual({ x: 60, y: 30 })
  })
})
