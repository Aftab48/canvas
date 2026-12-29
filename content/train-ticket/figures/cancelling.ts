import { useLayoutEffect, useReducer, useRef } from 'react'
import { tokenMs, useClock } from '@/kit/motion'
import * as rail from '@/lib/rail'

// The state of figures 1, 4 and 5: one person after another cancels, and each time the reader is shown who moves, in order.

/** A train, and what the last cancellation did for it. */
export interface Told<News> {
  readonly train: rail.Train
  /** Null at rest. */
  readonly news: News | null
}

export interface State<News> {
  /** What the words speak of while the tickets are on their way: the end of the replay before. */
  readonly was: Told<News>
  /** The train once everybody has moved. The next cancellation goes on from here, however soon it comes. */
  readonly now: Told<News>
  readonly shots: readonly rail.Shot[]
  /** The shot on show. */
  readonly at: number
  /** Everybody who has cancelled, in order. */
  readonly left: readonly rail.Leaver[]
}

export type Action = { type: 'cancel'; id: number } | { type: 'show'; at: number } | { type: 'end' } | { type: 'reset' }

export const isMoving = ({ at, shots }: State<unknown>) => at < shots.length - 1
/** What the caption, the verdict and the description speak of. They change once the reader has seen why. */
export const toldBy = <News>(state: State<News>) => (isMoving(state) ? state.was : state.now)

/** `newsOf` picks the caption from the trains on either side of a cancellation, once for each. */
export function cancelling<News>(opening: rail.Train, newsOf: (before: rail.Train, after: rail.Train) => News) {
  const rest: Told<News> = { train: opening, news: null }
  const start: State<News> = { was: rest, now: rest, shots: [{ train: opening, queue: opening, lift: null, placed: [] }], at: 0, left: [] }
  const reduce = (state: State<News>, action: Action): State<News> => {
    const last = state.shots.length - 1
    switch (action.type) {
      case 'reset':
        return start
      case 'end':
        return state.at === last ? state : { ...state, at: last }
      case 'show': {
        const at = Math.min(action.at, last)
        return at === state.at ? state : { ...state, at }
      }
      case 'cancel': {
        const before = state.now.train
        const place = before.passengers[action.id]?.place
        if (!place) return state
        const { train, steps } = rail.cancel(before, action.id)
        return {
          was: toldBy(state),
          now: { train, news: newsOf(before, train) },
          shots: rail.replay(before, steps),
          at: 0,
          left: [...state.left, { passenger: action.id, place }],
        }
      }
    }
  }
  return { start, reduce }
}

/** How long a shot stands, in lengths of --t-move: a ticket gets there in one, and then there is another to see it. */
const PACE = 2

/** Runs the replay. Give `figure` to the <Figure>, whose leaving the screen ends it. A new cancellation or a Reset does too. */
export function useCancelling<News>({ start, reduce }: ReturnType<typeof cancelling<News>>) {
  const figure = useRef<HTMLElement>(null)
  const shot = useRef(1)
  const [state, dispatch] = useReducer(reduce, start)
  const clock = useClock(
    figure,
    (elapsed) => dispatch({ type: 'show', at: Math.floor(elapsed / shot.current) }),
    () => dispatch({ type: 'end' }),
  )
  const { shots } = state
  // Before the page is painted, so that with reduced motion nothing but the end is ever seen.
  useLayoutEffect(() => {
    if (shots.length === 1) return clock.stop()
    shot.current = PACE * tokenMs('--t-move') || 1
    clock.start(shot.current * (shots.length - 1))
  }, [shots, clock])
  return { figure, state, dispatch }
}
