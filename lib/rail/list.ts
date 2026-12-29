/** What a cancellation and the first chart do to everybody who waits, one step at a time. */
import { findBerth, findSeat, statusOf, type Passenger, type Train } from './train'

export interface ListRule {
  /**
   * Whether the list passes over somebody whose trip doesn't fit and offers the gap to the next. True when left out. This
   * is ours and has to be said beside a figure: what Indian Railways does here isn't published. When it is false the
   * first in the list holds up everybody behind them.
   */
  readonly skip?: boolean
}

export interface Step {
  /**
   * `cancelled`: they gave up their ticket. `promoted`: they got a berth, or an RAC seat; `standing` says which.
   * `released`: the quotas became one pool. `dropped`: the chart is made and they were still waiting.
   */
  readonly kind: 'cancelled' | 'promoted' | 'released' | 'dropped'
  /** Who it happened to: one person, except that `released` has nobody and `dropped` everybody at once. */
  readonly passengers: readonly number[]
  /** The train after this step. `moved` on two of them in a row gives everybody whose ticket changed. */
  readonly train: Train
}

export interface Outcome {
  readonly train: Train
  /** In order. Empty when nothing could be done, and then the train is the one passed in. */
  readonly steps: readonly Step[]
}

const change = (train: Train, id: number, to: Partial<Passenger>): Train => ({
  ...train,
  passengers: train.passengers.map((passenger, i) => (i === id ? { ...passenger, ...to } : passenger)),
})

/**
 * Those who hope for something better, in the order they are asked: RAC, then the waiting lists, each in booking order.
 * RAC before the waiting list is documented. That the general list goes before the pooled one is ours, and matters only
 * once the chart has made one pool of them.
 */
function line({ passengers }: Train): number[] {
  const rank = (p: Passenger) => (statusOf(p) === 'RAC' ? 0 : p.quota === 'GN' ? 1 : 2)
  return passengers
    .flatMap((p, id) => (statusOf(p) === 'RAC' || statusOf(p) === 'WL' ? [id] : []))
    .sort((a, b) => rank(passengers[a]!) - rank(passengers[b]!) || a - b)
}

/** The next person to move up, or null when nobody can. */
function promote(train: Train, ids: readonly number[], skip: boolean): Step | null {
  // Two things are given out, and when nobody may be skipped each has its own first in line: the first of all for a
  // berth, and the first in the waiting list for a seat. Somebody with a seat can't hold up a seat.
  let berths = true
  for (const id of ids) {
    const { trip, quota, place } = train.passengers[id]!
    const better = (berths && findBerth(train, trip, quota)) || (place ? null : findSeat(train, trip, quota))
    if (better) return { kind: 'promoted', passengers: [id], train: change(train, id, { place: better }) }
    if (!skip) {
      if (!place) return null
      berths = false
    }
  }
  return null
}

/**
 * Goes down the list, gives the first person who fits what they fit, and starts again from the top until nobody moves.
 * That the list moves up by itself is documented; the order of the search is ours. It ends, because everybody only ever
 * goes from waiting to a seat or a berth, or from a seat to a berth.
 */
function settle(train: Train, skip: boolean): Step[] {
  const steps: Step[] = []
  for (let now = train; ; ) {
    // Until the chart each quota is a list of its own, so the first of one can't hold up the other.
    const lists = now.charted
      ? [line(now)]
      : (['GN', 'PQ'] as const).map((quota) => line(now).filter((id) => now.passengers[id]!.quota === quota))
    const step = lists.reduce<Step | null>((found, ids) => found ?? promote(now, ids, skip), null)
    if (!step) return steps
    steps.push(step)
    now = step.train
  }
}

const outcome = (train: Train, steps: readonly Step[]): Outcome => ({ train: steps.at(-1)?.train ?? train, steps })

/**
 * Somebody gives up their ticket, and what they held goes to whoever is next in their quota. Anybody can cancel, also
 * from the waiting list. After the chart this is a passenger who doesn't turn up: only those with a seat are left to
 * gain, which is what RAC is for (documented).
 */
export function cancel(train: Train, id: number, { skip = true }: ListRule = {}): Outcome {
  const leaver = train.passengers[id]
  if (!leaver || leaver.gone) return { train, steps: [] }
  const left = change(train, id, { place: null, gone: 'CAN' })
  return outcome(train, [{ kind: 'cancelled', passengers: [id], train: left }, ...settle(left, skip)])
}

/**
 * Makes the first chart. The quotas become one pool (that unused quota goes to RAC and the waiting list is documented,
 * that it all becomes one pool is ours), the lists move up, and whoever still waits is dropped. People with an RAC seat
 * stay on and travel.
 */
export function chart(train: Train, { skip = true }: ListRule = {}): Outcome {
  if (train.charted) return { train, steps: [] }
  const released = { ...train, charted: true }
  const steps: Step[] = [{ kind: 'released', passengers: [], train: released }, ...settle(released, skip)]
  const last = steps.at(-1)!.train
  const waiting = last.passengers.flatMap((p, id) => (statusOf(p) === 'WL' ? [id] : []))
  if (waiting.length > 0) {
    const dropped = waiting.reduce((now, id) => change(now, id, { gone: 'DROPPED' }), last)
    steps.push({ kind: 'dropped', passengers: waiting, train: dropped })
  }
  return outcome(train, steps)
}
