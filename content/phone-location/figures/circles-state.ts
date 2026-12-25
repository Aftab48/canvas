import type { Layout, Move } from '@/kit/geometry'
import { distance, standAmong, type Ground, type Point } from '@/lib/gps'
import { toStage, type Sheet } from './shared'

/** The state of figure 3, and how its ground lies on the two drawings. */
export interface State {
  /** Satellites A, B and C, then the phone. Metres from the middle of the ground, y down. */
  places: readonly [Point, Point, Point, Point]
  /** The one moved last, which is painted over the others. */
  front: number | null
}

export type Action = { type: 'move'; index: number; to: Point; byKey: boolean } | { type: 'reset' }

/** Where the phone stands in `places`. */
export const PHONE = 3

export const START: State = {
  places: [
    { x: -430, y: -60 },
    { x: 420, y: -120 },
    { x: 40, y: 400 },
    { x: -30, y: 120 },
  ],
  front: null,
}

/** 125 m is 45 px on the smallest phone, so that no two things there share a touch area. */
export const GROUND: Ground = { half: { x: 550, y: 410 }, gap: 125, catches: 20 }

export function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  const { index, to, byKey } = action
  const { places } = state
  const at = standAmong(places, index, to, byKey, GROUND)
  // Without room there it waits where it is.
  if (!at || distance(at, places[index]!) === 0) return state
  return { places: places.map((place, i) => (i === index ? at : place)) as unknown as State['places'], front: index }
}

export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 180, y: 220, scale: 0.36, turned: true },
  wide: { x: 310, y: 220, scale: 0.45 },
}

/** An arrow key moves a thing 10 m, in the direction it points on the drawing. */
export function moveOn(sheet: Sheet): Move {
  const { half } = GROUND
  const [from, to] = [toStage(sheet, { x: -half.x, y: -half.y }), toStage(sheet, half)]
  return { kind: 'free', step: 10 * sheet.scale, bounds: { x: [from.x, to.x], y: [from.y, to.y] } }
}
