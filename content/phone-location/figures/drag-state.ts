import type { Layout, Move } from '@/kit/geometry'
import { alongRay, distance, type Point } from '@/lib/gps'
import { toStage, toWorld, type Sheet } from './shared'

/** The state of figure 1, and where a satellite may stand on its two drawings. The still on the contents page starts from it. */
export interface State {
  /** Metres from the phone, y down. */
  satellites: readonly Point[]
  /** Picks the timing errors. */
  seed: number
  last: 'none' | 'drag' | 'measure'
  /** The satellite moved last, which is painted over the others so that it can be picked up again. */
  front: number | null
}

export type Action = { type: 'move'; satellite: number; to: Point } | { type: 'measure' } | { type: 'reset' }

export const PHONE: Point = { x: 0, y: 0 }

export const START: State = {
  satellites: [
    { x: -610, y: -500 },
    { x: 600, y: -650 },
    { x: 220, y: 825 },
    { x: -310, y: 770 },
  ],
  seed: 1,
  last: 'none',
  front: null,
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'measure':
      return { ...state, seed: state.seed + 1, last: 'measure' }
    case 'move':
      return {
        ...state,
        satellites: state.satellites.map((at, i) => (i === action.satellite ? action.to : at)),
        last: 'drag',
        front: action.satellite,
      }
  }
}

/**
 * The map round the phone. A satellite keeps outside the inner box and inside the outer one, given as half sizes in units.
 * The outer one leaves 31 px at the sides, which is where the focus ring round the panels ends.
 */
export interface Sky extends Sheet {
  inner: Point
  outer: Point
}

export const SKIES: Record<Layout['name'], Sky> = {
  narrow: { x: 180, y: 220, scale: 0.2, inner: { x: 92, y: 144 }, outer: { x: 148, y: 198 } },
  wide: { x: 310, y: 220, scale: 0.24, inner: { x: 104, y: 147 }, outer: { x: 266, y: 188 } },
}

/** An arrow key moves a satellite 20 m. */
export const moveOn = ({ x, y, scale, outer }: Sky): Move => ({
  kind: 'free',
  step: 20 * scale,
  bounds: { x: [x - outer.x, x + outer.x], y: [y - outer.y, y + outer.y] },
})

const between = (sky: Sky, at: Point): Point => {
  const { x, y } = alongRay({ x: at.x - sky.x, y: at.y - sky.y }, sky.inner, sky.outer)
  return { x: sky.x + x, y: sky.y + y }
}

/** Where a satellite is drawn. One placed far out on a wide screen is pulled in on a narrow one, in the same direction. */
export const satelliteAt = (sky: Sky, satellite: Point) => between(sky, toStage(sky, satellite))

/** The place in the world for a satellite dragged to a point of the drawing, or null on top of the phone, where no direction is left. */
export const draggedTo = (sky: Sky, point: Point) => (distance(point, sky) < 4 ? null : toWorld(sky, between(sky, point)))
