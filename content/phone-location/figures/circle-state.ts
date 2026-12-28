import type { Layout, Move } from '@/kit/geometry'
import { apart, type Point } from '@/lib/gps'
import { toStage, toWorld, type Sheet } from './shared'

/** The state of figure 2, and where its satellite may stand on the two drawings. */
export interface State {
  /** Metres, y down. */
  satellite: Point
}

export type Action = { type: 'move'; to: Point } | { type: 'reset' }

export const START: State = { satellite: { x: 0, y: 0 } }

export const reduce = (_: State, action: Action): State => (action.type === 'reset' ? START : { satellite: action.to })

/** The phone stands still. At rest a signal takes 1,500 billionths of a second to it, to within a hundredth of one. */
export const PHONE: Point = { x: 359.75, y: 269.81 }

/** The largest circle, in metres, that the other places go all the way round: the one at rest, which just fits on the narrow drawing. */
export const FULL = 450

/** The sheet is wider than it is high, so on a phone it is turned. */
export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 180, y: 220, scale: 0.36, turned: true },
  wide: { x: 310, y: 220, scale: 0.45 },
}

/** How far the satellite can go from the middle, in metres. The focus ring round its panels then stays on both drawings. */
const FAR: Point = { x: 550, y: 410 }
/** Nearer to the phone than this, in metres, the two would touch on a small screen. */
const NEAR = 100

/** An arrow key moves the satellite 10 m. */
export function moveOn(sheet: Sheet): Move {
  const [from, to] = [toStage(sheet, { x: -FAR.x, y: -FAR.y }), toStage(sheet, FAR)]
  return { kind: 'free', step: 10 * sheet.scale, bounds: { x: [from.x, to.x], y: [from.y, to.y] } }
}

/** The place in the world for a satellite dragged to a point of the drawing. Too near the phone, it is pushed straight out. */
export const draggedTo = (sheet: Sheet, point: Point) => apart(toWorld(sheet, point), [PHONE], NEAR)
