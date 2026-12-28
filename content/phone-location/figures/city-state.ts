import type { Layout, Move } from '@/kit/geometry'
import { coarseEstimate, solve, uncertainty, type Building, type City, type CityModel, type Point } from '@/lib/gps'
import { CITY_SIGMA, CONFIDENCE, HELP_SEED, HELP_SPREAD, NOISE, toStage, type Sheet } from './shared'

/** The state of figure 7, the city it walks through, and how that lies on its two drawings. */
export interface State {
  /** Metres. x runs from open ground into the city, y across the street. */
  phone: Point
  help: boolean
  reflections: boolean
  /** False at rest, when nothing is yellow but what the reader can grab. */
  touched: boolean
}

export type Action =
  | { type: 'walk'; to: Point }
  | { type: 'help'; on: boolean }
  | { type: 'reflections'; on: boolean }
  | { type: 'reset' }

/** The corner where the street enters the city. */
export const START: State = { phone: { x: 166, y: 180 }, help: false, reflections: true, touched: false }

/** Whole centimetres, so that a walk with the arrow keys ends on the same spot on both drawings, and on a wall or not. */
const whole = (metres: number) => Math.round(metres * 100) / 100

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'walk':
      return { ...state, phone: { x: whole(action.to.x), y: whole(action.to.y) }, touched: true }
    default:
      return { ...state, [action.type]: action.on, touched: true }
  }
}

const building = (x: number, y: number, width: number, height: number): Building => ({ x, y, width, height })

/** Six satellites far outside the map, and four short blocks along a street. */
export const CITY: City = {
  satellites: [
    { x: 830, y: 850 },
    { x: -80, y: 1030 },
    { x: -600, y: 520 },
    { x: -480, y: -370 },
    { x: 390, y: -710 },
    { x: 1020, y: -260 },
  ],
  buildings: [building(180, 90, 40, 60), building(280, 100, 70, 50), building(190, 210, 50, 50), building(310, 210, 40, 60)],
}

/** The two edges of the street, as y. */
export const STREET = [150, 210]

export const MODEL: CityModel = {
  noise: { sigma: NOISE, seed: 1 },
  trust: CITY_SIGMA,
  help: { sigma: HELP_SPREAD, seed: HELP_SEED },
  confidence: CONFIDENCE,
}

/** How far the circle round the rough place reaches, in metres. It is the same wherever the phone stands. */
export const ROUGH_REACH = (() => {
  const oval = uncertainty(solve([], [], { coarse: coarseEstimate(START.phone, HELP_SPREAD, HELP_SEED) }).covariance, CONFIDENCE)
  if (!oval.ok) throw new Error('The rough place of figure 7 has no circle')
  return oval.radius
})()

export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 0, y: 420, scale: 1, turned: true },
  wide: { x: 188, y: 4, scale: 1.2 },
}

/** The corners of the ground that the phone can be walked over, in metres. */
export const FIRST: Point = { x: 44, y: 66 }
export const LAST: Point = { x: 376, y: 294 }

/** An arrow key walks 2 m. */
export function moveOn(sheet: Sheet): Move {
  const [a, b] = [toStage(sheet, FIRST), toStage(sheet, LAST)]
  const span = (from: number, to: number) => [Math.min(from, to), Math.max(from, to)] as const
  return { kind: 'free', step: 2 * sheet.scale, bounds: { x: span(a.x, b.x), y: span(a.y, b.y) } }
}
