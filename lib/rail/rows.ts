/** One row of the drawing: who holds which stretch of a berth, what is empty, and who gave it up. */
import { freeLegs, statusOf, type Place, type Quota, type Train, type Trip } from './train'

/** Legs in order as trips, with neighbours joined up. */
const stretches = (legs: readonly number[]): Trip[] =>
  legs.reduce<Trip[]>((all, leg) => {
    const last = all.at(-1)
    return last?.to === leg ? [...all.slice(0, -1), { from: last.from, to: leg + 1 }] : [...all, { from: leg, to: leg + 1 }]
  }, [])

/** The stretches on which nobody holds a berth or seat, in order. */
export const gaps = (train: Train, place: Place): Trip[] => stretches(freeLegs(train, place))

const isSame = (a: Place, b: Place) => a.on === b.on && a.index === b.index

/** A berth or seat from end to end: each stretch, and who holds it. Null for nobody. */
export const rowOf = (train: Train, place: Place): { readonly trip: Trip; readonly passenger: number | null }[] =>
  [
    ...gaps(train, place).map((trip) => ({ trip, passenger: null })),
    ...train.passengers.flatMap(({ place: own, trip }, passenger) => (own && isSame(own, place) ? [{ trip, passenger }] : [])),
  ].sort((a, b) => a.trip.from - b.trip.from)

/** Everybody on the waiting list of a quota, first in line first. */
export const queueOf = ({ passengers }: Train, quota: Quota): number[] =>
  passengers.flatMap((p, id) => (statusOf(p) === 'WL' && p.quota === quota ? [id] : []))

/** Everybody with an RAC seat, RAC 1 first. */
export const sharersOf = ({ passengers }: Train): number[] => passengers.flatMap((p, id) => (statusOf(p) === 'RAC' ? [id] : []))

/** Somebody who cancelled, and what they had. The train itself forgets it. */
export interface Leaver {
  readonly passenger: number
  readonly place: Place
}

/** A part of a cancelled ticket that nobody has covered since. */
export interface Trace extends Leaver {
  readonly stretch: Trip
  /** All of the ticket is still there, so there is room for its name. */
  readonly whole: boolean
}

/**
 * What still shows of the cancelled tickets, which are drawn dashed where they lay. `left` is in the order they went. Where
 * two people in turn gave up the same stretch, only the later ticket shows, so no two traces overlap.
 */
export const traces = (train: Train, left: readonly Leaver[]): Trace[] =>
  left.flatMap(({ passenger, place }, i) => {
    const { trip } = train.passengers[passenger]!
    const later = left.slice(i + 1).flatMap((next) => (isSame(next.place, place) ? [train.passengers[next.passenger]!.trip] : []))
    const isIn = (leg: number, { from, to }: Trip) => leg >= from && leg < to
    const legs = freeLegs(train, place).filter((leg) => isIn(leg, trip) && !later.some((next) => isIn(leg, next)))
    return stretches(legs).map((stretch) => ({ passenger, place, stretch, whole: stretch.from === trip.from && stretch.to === trip.to }))
  })
