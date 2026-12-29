/** Who is in the way of a trip on one berth, and where. Figures 2 and 3 hatch that part of the other person's ticket. */
import type { Trip } from './train'

export interface Clash {
  readonly passenger: number
  /** The stretch that both of them want. */
  readonly stretch: Trip
}

/** `others` holds the trips on that berth under their passengers' numbers, and null for everybody who isn't on it. */
export const clashes = (trip: Trip, others: readonly (Trip | null)[]): Clash[] =>
  others.flatMap((other, passenger) => {
    if (!other) return []
    const stretch = { from: Math.max(trip.from, other.from), to: Math.min(trip.to, other.to) }
    return stretch.from < stretch.to ? [{ passenger, stretch }] : []
  })
