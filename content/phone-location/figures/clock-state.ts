import type { Layout } from '@/kit/geometry'
import { measuredRange, NANOSECOND, nanoseconds, solve, stepsInSight, type ClockPuzzle, type ClockReading, type Point } from '@/lib/gps'
import type { Sheet } from './shared'

/** The state of figure 5, and the one layout that it is about. Nothing on its map can be dragged. */
export interface State {
  /** What the phone takes off every timing, in billionths of a second. */
  correction: number
  /** Where the solver has got to, as an index in STEPS. Null while the reader turns the clock back by hand. */
  step: number | null
  running: boolean
  /** How often "Solve" has been pressed. */
  solves: number
}

export type Action = { type: 'slide'; to: number } | { type: 'solve' } | { type: 'step'; to: number } | { type: 'stop' } | { type: 'reset' }

export const START: State = { correction: 0, step: null, running: false, solves: 0 }

const SATELLITES = [
  { x: -500, y: 0 },
  { x: 250, y: -433 },
  { x: 250, y: 433 },
] as const
const PHONE: Point = { x: 50, y: 30 }

/** How far the phone's clock is ahead, in billionths of a second. The error that figure 4 opens with. */
const FAST = 500
const measured = (satellite: Point) => measuredRange(satellite, PHONE, { clockError: FAST * NANOSECOND })

export const PUZZLE: ClockPuzzle = {
  satellites: SATELLITES,
  ranges: [measured(SATELLITES[0]), measured(SATELLITES[1]), measured(SATELLITES[2])],
  phone: PHONE,
}

/** What the phone does when it works out its place and its clock by itself, from a guess well off to one side. */
export const STEPS = stepsInSight(solve(SATELLITES, PUZZLE.ranges, { start: { x: -300, y: 250, bias: 0 } })).map(({ x, y, bias }) => ({
  x,
  y,
  correction: nanoseconds(bias),
}))
export const LAST = STEPS.length - 1

/** The phone's guess at where it is: a step of the solver, or the answer once the reader has made the circles meet. */
export const guessOf = (step: number | null, { state }: ClockReading): Point | null =>
  step !== null ? STEPS[step]! : state === 'meet' ? STEPS[LAST]! : null

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'slide':
      return { ...state, correction: action.to, step: null, running: false }
    case 'solve':
      return { correction: 0, step: 0, running: true, solves: state.solves + 1 }
    case 'step':
      return { ...state, correction: STEPS[action.to]!.correction, step: action.to }
    case 'stop':
      return { ...state, running: false }
    case 'reset':
      return START
  }
}

/** Wide, the circles are at their largest and still stop short of the names, which start at 640. */
export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 180, y: 180, scale: 0.34, turned: true },
  wide: { x: 256, y: 220, scale: 0.42 },
}
