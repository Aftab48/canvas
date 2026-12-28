import { degrees, type Layout } from '@/kit/geometry'
import { bunch, distance, towards, type Point } from '@/lib/gps'
import type { Sheet } from './shared'

/** The state of figure 6, and the ring on its two drawings. */
export interface State {
  /** The directions of satellites A to D from the phone, in degrees clockwise from the right. Unwrapped, so they keep rising. */
  angles: readonly number[]
  /** False at rest, when the caption makes the whole point. */
  moved: boolean
}

export type Action = { type: 'turn'; satellite: number; to: number } | { type: 'reset' }

export const START: State = { angles: [225, 315, 405, 495], moved: false }

/** The satellites push each other along like beads, and stay this many degrees apart. */
export const GAP = 25

/** The draws of the noise behind the twenty readings. With these, 19 land inside the oval at rest and in the tightest bunch. */
export const SEEDS = Array.from({ length: 20 }, (_, i) => 78 + i)

export const reduce = (state: State, action: Action): State =>
  action.type === 'reset' ? START : { angles: bunch(state.angles, action.satellite, action.to, GAP), moved: true }

/** The ground round the phone, to scale, and round that the ring, which gives directions only. */
export interface Ring extends Sheet {
  /** From the phone to the satellites, and to the arc over the directions that they cover. */
  radius: number
  arc: number
}

/** The largest oval reaches 107 units when narrow and 134 when wide. The satellites leave 31 px at the sides, for the focus ring. */
export const RINGS: Record<Layout['name'], Ring> = {
  narrow: { x: 180, y: 190, scale: 1.6, radius: 149, arc: 120 },
  wide: { x: 310, y: 230, scale: 2, radius: 195, arc: 148 },
}

/** The point of a drawing this many units from the phone. */
export const aroundAt = ({ x, y }: Ring, angle: number, units: number): Point => {
  const off = towards(angle, units)
  return { x: x + off.x, y: y + off.y }
}

/** The direction a satellite is dragged to, or null on top of the phone, where there is none worth having. */
export const directionOf = (ring: Ring, point: Point) => (distance(point, ring) < 8 ? null : degrees(ring, point))
