/** A cancellation in the order it happens, one drawing at a time, so that the reader sees why somebody moved. */
import type { Step } from './list'
import { standing, statusOf, type Standing, type Train } from './train'

/** What the drawing shows between a press and its end: the places after a step, and the queue before or after it. */
export interface Shot {
  /** Whose places to draw. */
  readonly train: Train
  /** Whose waiting-list numbers to draw. While somebody goes up this is the train before, so the hole they left shows. */
  readonly queue: Train
  /** Who is on their way up, to be painted over the others. */
  readonly lift: number | null
  /** Everybody who has been given a new place so far. These are the yellow tickets. */
  readonly placed: readonly number[]
}

/** The shots of `cancel(before, id).steps`. Whoever gets a place takes two, any other step one. The last is the end. */
export function replay(before: Train, steps: readonly Step[]): Shot[] {
  const shots: Shot[] = []
  let was = before
  let placed: readonly number[] = []
  for (const { kind, passengers, train } of steps) {
    if (kind === 'promoted') {
      placed = [...placed, ...passengers]
      shots.push({ train, queue: was, lift: passengers[0]!, placed })
    }
    shots.push({ train, queue: train, lift: null, placed })
    was = train
  }
  return shots
}

/** What somebody's ticket says in a shot. Whoever has a place reads it there, and the others keep the number of their row. */
export const seen = ({ train, queue }: Pick<Shot, 'train' | 'queue'>, id: number): Standing =>
  standing(statusOf(train.passengers[id]!) === 'WL' ? queue : train, id)
