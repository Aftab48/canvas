import { pathOf } from '@/kit/geometry'
import type { LayoutReading, Point } from '@/lib/gps'

// What the seven figures of this essay have in common: the settings of the model, and the way from the world to the
// two drawings. The symbols they share are in shapes.tsx, and the marks that need the stage around them in marks.tsx.

/** Spread of the timing noise, in metres. */
export const NOISE = 5
/** The chance that an oval holds the phone. The words say "19 times in 20". */
export const CONFIDENCE = 0.95
/** In figure 7, how far out the phone expects each signal to be, in metres. More than NOISE, because walls make some late. */
export const CITY_SIGMA = 20
/** The spread of the rough place from Wi-Fi and cell towers, in metres, and the draw that puts it where it is. Figure 7. */
export const HELP_SPREAD = 20
export const HELP_SEED = 4

/** Satellites go by letters, because the numbers on a drawing are callouts. */
export const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const

/** The sign in front of a verdict. A fix that is only loose or poor has none. */
export const TONES: Partial<Record<LayoutReading['verdict'], 'pass' | 'fault'>> = { tight: 'pass', 'no-fix': 'fault', 'two-places': 'fault' }

/** In the wide drawings of figures 1 to 6: where the balloons of the names stand, and how wide a name may run. */
export const NAMES = { x: 650, wrap: 208 }

/** How a flat piece of the world lies on a drawing. */
export interface Sheet {
  /** Where the world's 0,0 stands, in drawing units. */
  x: number
  y: number
  /** Drawing units to a metre. */
  scale: number
  /** Turned a quarter anticlockwise, so that what lies to the right in the world points up on a phone. */
  turned?: boolean
}

/** From the world, in metres, to a drawing. */
export const toStage = ({ x, y, scale, turned }: Sheet, at: Point): Point =>
  turned ? { x: x + at.y * scale, y: y - at.x * scale } : { x: x + at.x * scale, y: y + at.y * scale }

/** From a drawing back to the world, in metres. */
export const toWorld = ({ x, y, scale, turned }: Sheet, at: Point): Point =>
  turned ? { x: (y - at.y) / scale, y: (at.x - x) / scale } : { x: (at.x - x) / scale, y: (at.y - y) / scale }

/** An angle from the library, such as an oval's, as degrees for SVG on this drawing. */
export const toStageAngle = ({ turned }: Sheet, degrees: number) => (turned ? degrees - 90 : degrees)

/** The chain line of a signal by way of these points, the last one at the phone. It is drawn from there, so that the arrowhead always stands on a dash. */
export const signalPath = (...points: readonly Point[]) => pathOf([...points].reverse())

/** Where a range circle carries its letter: 35 degrees clockwise of the phone, clear of the line between the two. In drawing units. */
export function tagPlace(satellite: Point, phone: Point, radius: number): Point {
  const way = Math.atan2(phone.y - satellite.y, phone.x - satellite.x) + (35 * Math.PI) / 180
  return { x: satellite.x + radius * Math.cos(way), y: satellite.y + radius * Math.sin(way) }
}
