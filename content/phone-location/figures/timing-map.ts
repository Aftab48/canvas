import type { Layout } from '@/kit/geometry'
import type { Point } from '@/lib/gps'
import type { Sheet } from './shared'

// The world of figure 4, in metres, and where its circles run on the two drawings.

export const SATELLITE: Point = { x: 0, y: 0 }
/** Level with the satellite, so that an error lies level too and takes a plain dimension line. */
export const PHONE: Point = { x: 300, y: 0 }

export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 40, y: 160, scale: 0.5 },
  wide: { x: 70, y: 170, scale: 0.9 },
}

/** The point of a circle round the satellite in this direction, in degrees clockwise from the phone. */
export function pointAt({ x, y, scale }: Sheet, radius: number, degrees: number): Point {
  const turn = (degrees * Math.PI) / 180
  return { x: x + radius * scale * Math.cos(turn), y: y + radius * scale * Math.sin(turn) }
}

/** The point where the right-hand side of a circle round the satellite passes this height of the drawing. */
export const pointLevelWith = ({ x, y, scale }: Sheet, radius: number, height: number): Point => ({
  x: x + Math.sqrt((radius * scale) ** 2 - (height - y) ** 2),
  y: height,
})
