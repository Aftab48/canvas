/**
 * Which caption a state gets. A function here returns a key, and strings/en.ts has the words under it, so that
 * tests/rail/essay.test.ts can check that they are true wherever they show. The caption at rest is `start` in every
 * figure, and a figure shows it until something has happened.
 */
import type { Run } from './run'
import { book, findBerth, findSeat, fits, freeLegs, standing, statusOf, type Place, type Train, type Trip } from './train'
import { SHARE_ONE_BERTH } from './trains'

/** What a cancellation did, as the captions of figures 1, 4 and 5 tell it. */
export interface News<Key extends string> {
  readonly key: Key
  /** Who cancelled. */
  readonly by: number
  /** Who else went up first: a passenger who isn't the reader. */
  readonly other: number | null
  /** How many people were ahead of the reader in their queue. */
  readonly ahead: number
  /** The reader's number now, or null when they have a berth. */
  readonly number: number | null
}

/** What all three have in common. `before` and `after` are the trains on either side of one `cancel`. */
function read(before: Train, after: Train, you: number) {
  const hasGone = (id: number) => after.passengers[id]!.gone !== null && before.passengers[id]!.gone === null
  const isUp = (id: number) => after.passengers[id]!.place !== null && after.passengers[id]!.place !== before.passengers[id]!.place
  const ids = after.passengers.map((_, id) => id)
  const [was, now] = [standing(before, you), standing(after, you)]
  // Whoever gets a whole berth comes before whoever takes the seat they leave.
  const others = ids.filter((id) => id !== you && isUp(id)).sort((a, b) => Number(isSeat(after, a)) - Number(isSeat(after, b)))
  return { was, now, by: ids.find(hasGone) ?? -1, other: others[0] ?? null, ahead: (was.number ?? 1) - 1, number: now.number }
}
const isSeat = (train: Train, id: number) => statusOf(train.passengers[id]!) === 'RAC'

/** Figure 1. */
export type CancelKey =
  | 'in-past'
  | 'in-first'
  | 'in-with'
  | 'up'
  | 'passed'
  | 'nobody'
  | 'had-other'
  | 'had-nobody'
  | 'no-queue'

export function cancelNews(before: Train, after: Train, you: number): News<CancelKey> {
  const { was, now, ...rest } = read(before, after, you)
  const news = (key: CancelKey) => ({ key, ...rest })
  if (before.passengers.every((p) => statusOf(p) !== 'WL')) return news('no-queue')
  if (was.status === 'CNF') return news(rest.other === null ? 'had-nobody' : 'had-other')
  if (now.status === 'CNF') return news(rest.other !== null ? 'in-with' : rest.ahead === 0 ? 'in-first' : 'in-past')
  if (rest.other === null) return news('nobody')
  return news(rest.other < you ? 'up' : 'passed')
}

/** Figure 2: which berth each of the six is on, in the order of `SHARE_ONE_BERTH.trips`. */
export type Shares = readonly (number | null)[]

/** Figure 2's train with everybody on the berth they were dragged to, but for one person if you name them. */
export const share = (on: Shares, without?: number): Train =>
  SHARE_ONE_BERTH.trips.reduce((train, trip, id) => {
    const berth = id === without ? null : on[id]
    return berth === null || berth === undefined ? train : book(train, { trip, berth })
  }, SHARE_ONE_BERTH.train)

export type ShareKey = 'start' | 'placed' | 'off' | 'refused' | 'stuck' | 'full' | 'five'

/** Figure 2. `last` is whoever was moved last, and `refused` that their last move didn't land. */
export function shareNews(on: Shares, last: number | null, refused: boolean): ShareKey {
  const train = share(on)
  const berths = train.berths.map((_, index): Place => ({ on: 'berth', index }))
  const seated = on.filter((berth) => berth !== null).length
  if (last === null) return 'start'
  if (refused) return 'refused'
  if (seated === 0) return 'start'
  if (seated === 5) return berths.every((berth) => freeLegs(train, berth).length === 0) ? 'full' : 'five'
  const canGoOn = SHARE_ONE_BERTH.trips.some((trip, id) => on[id] === null && berths.some((berth) => fits(train, berth, trip)))
  if (!canGoOn) return 'stuck'
  return on[last] === null ? 'off' : 'placed'
}

/** Figure 4. */
export type SeatKey = 'chain' | 'chain-second' | 'up' | 'in' | 'nobody' | 'had'

export function seatNews(before: Train, after: Train, you: number): News<SeatKey> {
  const { was, now, ...rest } = read(before, after, you)
  const { other } = rest
  const news = (key: SeatKey) => ({ key, ...rest })
  if (was.status === 'CNF') return news('had')
  if (now.status === 'CNF') return news('in')
  if (other === null) return news('nobody')
  if (was.status === 'RAC') return news('up')
  return news(standing(before, other).number === 1 ? 'chain' : 'chain-second')
}

/** Figure 5. `rival` is the number one of the other queue. */
export type QuotaKey = 'theirs' | 'yours' | 'yours-only' | 'goes' | 'nobody'

export function quotaNews(before: Train, after: Train, you: number, rival: number): News<QuotaKey> {
  const { was, now, ...rest } = read(before, after, you)
  const news = (key: QuotaKey) => ({ key, ...rest })
  if (was.status === 'WL' && now.status === 'CNF')
    return news(statusOf(before.passengers[rival]!) === 'WL' ? 'yours' : 'yours-only')
  if (rest.other === null) return news('nobody')
  return news(now.status === 'WL' ? 'theirs' : 'goes')
}

/** Figure 7. */
export type RunKey =
  | 'no-cancel'
  | 'held-up'
  | 'outranked'
  | 'first-dropped'
  | 'never-moved'
  | 'fell-dropped'
  | 'at-chart'
  | 'seat'
  | 'seat-to-berth'
  | 'berth'

/**
 * `held-up`: a place fits the reader to the end, and nobody may skip. `outranked`: one did fit when the quotas became one
 * pool, and somebody whom the list asks sooner got it. In the other three ways of being dropped nothing fitted then.
 */
export function runNews({ booked, waiting, charted, steps }: Run, you: number): RunKey {
  const [first, last, end] = [booked, waiting, charted].map((train) => standing(train, you))
  const { trip, quota } = charted.passengers[you]!
  const hasRoom = (train: Train) => (findBerth(train, trip, quota) ?? findSeat(train, trip, quota)) !== null
  if (steps.every(({ kind }) => kind !== 'cancelled')) return 'no-cancel'
  if (end!.status === 'DROPPED') {
    if (hasRoom(charted)) return 'held-up'
    if (steps.some(({ kind, train }) => kind === 'released' && hasRoom(train))) return 'outranked'
    return last!.number === 1 ? 'first-dropped' : last!.number === first!.number ? 'never-moved' : 'fell-dropped'
  }
  if (last!.status === 'WL') return 'at-chart'
  if (end!.status === 'RAC') return 'seat'
  return last!.status === 'RAC' ? 'seat-to-berth' : 'berth'
}

/** The stretches on which nobody holds a berth or seat, in order. For the descriptions, which say what is empty. */
export const gaps = (train: Train, place: Place): Trip[] =>
  freeLegs(train, place).reduce<Trip[]>((all, leg) => {
    const last = all.at(-1)
    return last?.to === leg ? [...all.slice(0, -1), { from: last.from, to: leg + 1 }] : [...all, { from: leg, to: leg + 1 }]
  }, [])
