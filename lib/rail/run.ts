/**
 * Figure 7: an invented crowd that fills an invented train, and one more passenger, who is the reader. The chance is all in
 * the crowd, which is drawn once from a seed. The rules have none, so whatever the reader changes is the only change.
 */
import { createRandom } from '../random'
import { cancel, chart, type ListRule, type Step } from './list'
import { book, findBerth, findSeat, makeTrain, statusOf, STATIONS, type Quota, type Request, type Train, type Trip } from './train'

/** Every trip between two of the six stations, fifteen of them, by where they start and then by where they end. */
export const TRIPS: readonly Trip[] = Array.from({ length: STATIONS }, (_, from) =>
  Array.from({ length: STATIONS - 1 - from }, (_, i) => ({ from, to: from + 1 + i })),
).flat()

const BERTHS: readonly Quota[] = ['GN', 'GN', 'GN', 'GN', 'GN', 'PQ', 'PQ', 'PQ']
const RAC_BERTHS = 1
/** How many people wait in each queue when the reader books. */
const AHEAD = 5
/** How many people book after the reader. */
const BEHIND = 12

export interface Crowd {
  /**
   * The train as the reader finds it. No berth or seat is empty on any leg and the two queues are equally long, so the
   * reader gets the same number whichever trip and queue they choose.
   */
  readonly train: Train
  /** Who books after the reader. */
  readonly later: readonly Request[]
  /** The reader's id: they book next. */
  readonly you: number
  /** Everybody except the reader, in the order in which they would cancel. */
  readonly leaving: readonly number[]
}

/**
 * The crowd of figure 7. It was chosen because on it both rules let somebody in, and because one more cancellation, up to
 * 20 of them, never costs the reader a place they had. That isn't so in every crowd: a berth goes to the first who fits
 * at that moment, so an earlier gap can go to somebody who then stands in the reader's way.
 */
const SEED = 4

/** Trips are drawn evenly and quotas by how many berths each has. Both are invented, like the train. */
export function makeCrowd(seed = SEED): Crowd {
  const random = createRandom(seed)
  const draw = (): Request => ({ trip: random.pick(TRIPS), quota: random.pick(BERTHS) })
  const queues = ({ passengers }: Train) =>
    (['GN', 'PQ'] as const).map((quota) => passengers.filter((p) => p.quota === quota && statusOf(p) === 'WL').length)
  const full = (train: Train) =>
    TRIPS.every((trip) => !findBerth(train, trip, 'GN') && !findBerth(train, trip, 'PQ') && !findSeat(train, trip, 'GN'))

  let train = makeTrain(BERTHS, RAC_BERTHS)
  while (queues(train).some((length) => length < AHEAD) || !full(train)) {
    const next = book(train, draw())
    // Somebody who would make a queue too long is left out, and the draw goes on until the last gap is sold.
    if (queues(next).every((length) => length <= AHEAD)) train = next
  }
  const you = train.passengers.length
  const later = Array.from({ length: BEHIND }, draw)
  const others = Array.from({ length: you + 1 + BEHIND }, (_, id) => id).filter((id) => id !== you)
  return { train, later, you, leaving: random.shuffle(others) }
}

export interface RunInput extends ListRule {
  readonly trip: Trip
  readonly quota: Quota
  /** How many of `leaving` cancel before the chart. */
  readonly cancellations: number
}

export interface Run {
  /** Everybody has booked and nobody has cancelled yet. */
  readonly booked: Train
  /** After the last cancellation, just before the chart. */
  readonly waiting: Train
  /** After the chart. */
  readonly charted: Train
  /** Every step from `booked` to `charted`. */
  readonly steps: readonly Step[]
  /** Who began on the waiting list and travels all the same, on a berth or an RAC seat, in booking order. */
  readonly gotIn: readonly number[]
}

/** The reader books, the others after them book, so many cancel, and the chart is made. */
export function run({ train, later, leaving }: Crowd, { trip, quota, cancellations, skip }: RunInput): Run {
  const booked = [{ trip, quota }, ...later].reduce(book, train)
  let waiting = booked
  const steps: Step[] = []
  for (const id of leaving.slice(0, Math.max(0, cancellations))) {
    const after = cancel(waiting, id, { skip })
    steps.push(...after.steps)
    waiting = after.train
  }
  const last = chart(waiting, { skip })
  steps.push(...last.steps)
  const gotIn = last.train.passengers.flatMap((p, id) => (p.bookedAs.status === 'WL' && p.place ? [id] : []))
  return { booked, waiting, charted: last.train, steps, gotIn }
}
