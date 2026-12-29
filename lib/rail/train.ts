/**
 * A train as a set of berths, each sold stretch by stretch, and the people who hold them.
 *
 * Each rule below says how sure it is, as the research for the essay does. "Documented": an official page says it.
 * "Ours": a choice made for this model, because Indian Railways doesn't publish what its own system does.
 */

/** Six invented stations, 0 to 5, so five legs. Leg `n` runs from station `n` to station `n + 1`. */
export const STATIONS = 6
export const LEGS = STATIONS - 1

/** General and pooled. The quotas are documented; giving a train only these two is ours. */
export type Quota = 'GN' | 'PQ'

/** From one station to a later one. The leg that starts at `to` is no part of it. */
export interface Trip {
  readonly from: number
  readonly to: number
}

/** A whole berth, or one of the two seats that an RAC berth is split into: seats 0 and 1 are RAC berth 0, and so on. */
export interface Place {
  readonly on: 'berth' | 'seat'
  /** Counted from 0, berths and seats each for themselves. */
  readonly index: number
}

export type Status = 'CNF' | 'RAC' | 'WL' | 'CAN' | 'DROPPED'

export interface Standing {
  readonly status: Status
  /** The place in the queue, from 1. Null for everybody who isn't in one. */
  readonly number: number | null
  readonly place: Place | null
}

/** Somebody who asks for a ticket. */
export interface Request {
  readonly trip: Trip
  /** General when left out. */
  readonly quota?: Quota
  /** The berth they would like. They get it if it is free for them when they book, which is documented. */
  readonly berth?: number
}

export interface Passenger {
  readonly trip: Trip
  readonly quota: Quota
  /** Null for somebody who waits or has gone. */
  readonly place: Place | null
  readonly gone: 'CAN' | 'DROPPED' | null
  /** What the ticket said on the day it was booked. It is history: it can't be worked out from the train as it is now. */
  readonly bookedAs: Standing
}

/**
 * Everything there is to know. A passenger's id is their index in `passengers`, which is in booking order, and nobody is
 * ever taken out. Status and number aren't stored: `standing` works them out.
 */
export interface Train {
  /** The quota each berth belongs to. */
  readonly berths: readonly Quota[]
  /** Berths set aside for sharing, two seats each. They are for the general quota until the chart. */
  readonly racBerths: number
  readonly passengers: readonly Passenger[]
  /** Once the first chart is made the quotas are one pool. */
  readonly charted: boolean
}

/** The legs of a trip as bits, so that two trips clash when their bits do. */
const legBits = ({ from, to }: Trip) => (1 << to) - (1 << from)
const legsIn = (bits: number) => Array.from({ length: LEGS }, (_, leg) => leg).filter((leg) => bits & (1 << leg))
const WHOLE_ROUTE = legBits({ from: 0, to: LEGS })

/** For every berth, or every seat, the legs on which somebody holds it. */
function heldBits(train: Train, on: Place['on']): number[] {
  const held = Array<number>(on === 'berth' ? train.berths.length : 2 * train.racBerths).fill(0)
  for (const { place, trip } of train.passengers) if (place?.on === on) held[place.index]! |= legBits(trip)
  return held
}

export const isTrip = ({ from, to }: Trip) =>
  Number.isInteger(from) && Number.isInteger(to) && from >= 0 && from < to && to < STATIONS

/** Whether somebody of this quota may have a berth of that one. A berth keeps to its quota until the chart: ours. */
const open = (train: Train, berth: Quota, quota: Quota) => train.charted || berth === quota

/** The legs on which nobody holds this berth or seat, in order. */
export function freeLegs(train: Train, place: Place): number[] {
  const held = heldBits(train, place.on)[place.index]
  return held === undefined ? [] : legsIn(WHOLE_ROUTE & ~held)
}

/**
 * Whether this berth or seat is empty for the whole of the trip. Trips that only touch at a station don't clash. That a
 * berth is sold again for another stretch is documented, and testing it leg by leg is the plain reading of that. Whose
 * quota the berth belongs to isn't looked at.
 */
export function fits(train: Train, place: Place, trip: Trip): boolean {
  const held = heldBits(train, place.on)[place.index]
  return isTrip(trip) && held !== undefined && !(held & legBits(trip))
}

/**
 * The first berth that is free for the whole trip in the person's own quota. Lowest number first is ours: which of several
 * free berths the real system picks isn't published. So is one berth for the whole way, with no change on the road.
 */
export function findBerth(train: Train, trip: Trip, quota: Quota): Place | null {
  const held = heldBits(train, 'berth')
  const index = held.findIndex((bits, i) => open(train, train.berths[i]!, quota) && !(bits & legBits(trip)))
  return index < 0 ? null : { on: 'berth', index }
}

/** The first RAC seat free for the whole trip. Only the general quota has RAC until the chart: ours. */
export function findSeat(train: Train, trip: Trip, quota: Quota): Place | null {
  if (!open(train, 'GN', quota)) return null
  const index = heldBits(train, 'seat').findIndex((bits) => !(bits & legBits(trip)))
  return index < 0 ? null : { on: 'seat', index }
}

export interface Why {
  /**
   * `full`: on some leg every berth of the quota is taken. `split`: every leg has an empty berth, and no berth is empty
   * the whole way. `free`: a berth fits, so somebody who waits all the same is held up by the first in the list.
   */
  readonly reason: 'free' | 'full' | 'split'
  /** The berth that fits, when one does. */
  readonly berth: Place | null
  /** The legs of the trip on which every berth is taken. */
  readonly fullLegs: readonly number[]
}

/** Why somebody with this trip has a berth to get, or has none. It speaks of berths and leaves RAC seats out. */
export function why(train: Train, trip: Trip, quota: Quota = 'GN'): Why {
  const berth = findBerth(train, trip, quota)
  const own = heldBits(train, 'berth').filter((_, i) => open(train, train.berths[i]!, quota))
  const fullLegs = legsIn(own.reduce((all, bits) => all & bits, legBits(trip)))
  return { reason: berth ? 'free' : fullLegs.length > 0 ? 'full' : 'split', berth, fullLegs }
}

/** What a passenger's place, or their going, makes of their ticket. */
export const statusOf = ({ place, gone }: Passenger): Status =>
  gone ?? (place ? (place.on === 'berth' ? 'CNF' : 'RAC') : 'WL')

/**
 * What somebody's ticket says now. The number is their place among the people of the same status, in booking order, and
 * in the waiting list among those of their own quota. That is the plain meaning of the two columns on the enquiry page.
 */
export function standing(train: Train, id: number): Standing {
  const me = train.passengers[id]
  if (!me) throw new RangeError(`No passenger ${id}`)
  const status = statusOf(me)
  const queue = status === 'RAC' || status === 'WL'
  const ahead = (other: Passenger, i: number) =>
    i <= id && statusOf(other) === status && (status === 'RAC' || other.quota === me.quota)
  return { status, number: queue ? train.passengers.filter(ahead).length : null, place: me.place }
}

export interface Move {
  readonly passenger: number
  /** Null for somebody who has only just booked. */
  readonly was: Standing | null
  readonly now: Standing
}

/** Everybody whose ticket says something else in `after` than in `before`, in booking order. */
export function moved(before: Train, after: Train): Move[] {
  return after.passengers.flatMap((_, passenger) => {
    const was = passenger < before.passengers.length ? standing(before, passenger) : null
    const now = standing(after, passenger)
    // Nobody changes berths, so a new place always comes with a new status.
    return was && was.status === now.status && was.number === now.number ? [] : [{ passenger, was, now }]
  })
}

/**
 * Sells one ticket: a berth of the person's quota, else an RAC seat, else a place on the waiting list. First come, first
 * served and that order of the three are documented. A newcomer whose trip fits a gap gets it while people with longer
 * trips wait: ours, and the same whether or not the list may skip.
 *
 * The same train comes back when there is nothing to sell: a trip that isn't one, or a chart already made.
 */
export function book(train: Train, { trip, quota = 'GN', berth }: Request): Train {
  if (train.charted || !isTrip(trip)) return train
  const wish: Place | null = berth === undefined ? null : { on: 'berth', index: berth }
  const granted = wish && train.berths[wish.index] === quota && fits(train, wish, trip)
  const place = granted ? wish : (findBerth(train, trip, quota) ?? findSeat(train, trip, quota))
  const sold = (bookedAs: Standing): Train => ({
    ...train,
    passengers: [...train.passengers, { trip, quota, place, gone: null, bookedAs }],
  })
  // The number depends on who else is in the queue, so it is read off the train with the newcomer already on it.
  return sold(standing(sold({ status: 'WL', number: null, place: null }), train.passengers.length))
}

/** An empty train that then sells these tickets, one after another. */
export const makeTrain = (berths: readonly Quota[], racBerths = 0, requests: readonly Request[] = []): Train =>
  requests.reduce(book, { berths, racBerths, passengers: [], charted: false })
