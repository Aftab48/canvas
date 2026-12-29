/** Where a ticket of figure 2 can go: what a drop does, what the arrow keys do, and who is in the way. */
import { clashes, type Clash } from './clashes'
import { share, type Shares } from './news'
import { fits } from './train'
import { SHARE_ONE_BERTH } from './trains'

/** The places of a ticket from the foot of the drawing up: waiting, then the lower berth on the page, then the upper one. */
export const PLACES_UP: readonly (number | null)[] = [null, 1, 0]

/** Whether this person's whole trip is empty on a berth. Where they lie themselves doesn't count. */
export const hasRoom = (on: Shares, id: number, berth: number) =>
  fits(share(on, id), { on: 'berth', index: berth }, SHARE_ONE_BERTH.trips[id]!)

/** The parts of the tickets on a berth that keep this person off it. */
export const inTheWay = (on: Shares, id: number, berth: number): Clash[] =>
  clashes(
    SHARE_ONE_BERTH.trips[id]!,
    SHARE_ONE_BERTH.trips.map((trip, other) => (other !== id && on[other] === berth ? trip : null)),
  )

/** How many people have a berth, and how many berths they take. */
export function seated(on: Shares) {
  const taken = on.filter((berth) => berth !== null)
  return { people: taken.length, berths: new Set(taken).size }
}

/**
 * Where a key sends a ticket: one place on, or to the first or the last. It passes over a berth with no room, or nobody
 * could reach the upper berth past a full lower one. `refused` is the berth that was tried last when none had room. Null
 * when there is nowhere further to go.
 */
export function climb(on: Shares, id: number, way: 'up' | 'down' | 'first' | 'last') {
  const at = PLACES_UP.indexOf(on[id]!)
  const tries = { up: PLACES_UP.slice(at + 1), down: PLACES_UP.slice(0, at).reverse(), first: PLACES_UP.slice(0, 1), last: PLACES_UP.slice(-1) }[way]
  const to = tries.find((berth) => berth === null || hasRoom(on, id, berth))
  if (to !== undefined) return { to, refused: null }
  const tried = tries.at(-1)
  return tried === undefined ? null : { to: on[id]!, refused: tried }
}
