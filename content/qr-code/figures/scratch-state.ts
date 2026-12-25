import { scratchSquares, type Level, type Point } from '@/lib/qr'
import { codeAt, examine } from './address'

/** The state that figure 1 and the opening of the contents page share: a sticker, a coin and what the coin has scratched. */
export interface State {
  level: Level
  /** Lines of the coin, in fractions of the sticker. A scratch stays where it is when a new level prints other squares there. */
  strokes: readonly (readonly Point[])[]
  coin: Point
  /** The squares under all those lines, at this level. */
  hit: ReadonlySet<number>
  /** Those the last action added. */
  fresh: ReadonlySet<number>
  /** The bytes each block had lost before the last action, or null when there is nothing to compare with. */
  before: readonly number[] | null
  last: 'none' | 'scratch' | 'level'
}

export type Action =
  /** `starts` is a new scratch: a press, a tap or an arrow key. Without it the coin goes on from where it is. */
  { type: 'scratch'; path: readonly Point[]; starts: boolean } | { type: 'level'; level: Level } | { type: 'reset' }

/** The light margin of four squares on both sides. */
const MARGINS = 8

/** From a fraction of the sticker to a place on the code, in squares from its corner. */
export const inSquares = (size: number, { x, y }: Point): Point => ({
  x: x * (size + MARGINS) - MARGINS / 2,
  y: y * (size + MARGINS) - MARGINS / 2,
})

/** The edge of the coin is 1/18 of the sticker wide, at every level. */
function squaresUnder(level: Level, stroke: readonly Point[]) {
  const { size } = codeAt(level)
  const points = stroke.map((point) => inSquares(size, point))
  // A single point is a tap.
  return points.flatMap((to, i) => (i || points.length === 1 ? scratchSquares(size, points[i - 1] ?? to, to, (size + MARGINS) / 18) : []))
}

const lostBytes = ({ level, hit }: State) => examine(codeAt(level), hit).report.blocks.map(({ changed }) => changed.length)

const ZIGZAG: readonly Point[] = [
  { x: 0.35, y: 0.6 },
  { x: 0.73, y: 0.31 },
  { x: 0.34, y: 0.73 },
  { x: 0.71, y: 0.48 },
]

export const START: State = {
  level: 'H',
  strokes: [ZIGZAG],
  coin: ZIGZAG.at(-1)!,
  hit: new Set(squaresUnder('H', ZIGZAG)),
  fresh: new Set(),
  before: null,
  last: 'none',
}

export function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'level') {
    const { level } = action
    const hit = new Set(state.strokes.flatMap((stroke) => squaresUnder(level, stroke)))
    return { ...state, level, hit, fresh: new Set(), before: null, last: 'level' }
  }
  const stroke = action.starts ? action.path : [state.coin, ...action.path]
  const added = squaresUnder(state.level, stroke).filter((square) => !state.hit.has(square))
  return {
    ...state,
    strokes: [...state.strokes, stroke],
    coin: stroke.at(-1)!,
    hit: new Set([...state.hit, ...added]),
    fresh: new Set(action.starts ? added : [...state.fresh, ...added]),
    before: action.starts ? lostBytes(state) : state.before,
    last: 'scratch',
  }
}
