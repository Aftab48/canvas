import { along, type Point } from '@/kit/geometry'
import { ACTORS, type Actor, type HopFacts } from '@/lib/upi'
import { lensStops, partyPlaces, routeOf, type Places } from './places'

const { narrow, wide } = partyPlaces(8)

/**
 * The party map of figure 3 and the card under it.
 *
 * The lens stands a little off the middle of some parties, or its rings would run through their names and through the @ on
 * the address book. When narrow the book is 5 units nearer to its bank for that, because the lens can't come any nearer to
 * the speaker.
 *
 * The card runs from `left` to `right`, with its values at `value`. Its party stands at `head`, over the first of its rules.
 */
export const LOOK_UP_PLACES = {
  narrow: {
    ...narrow,
    book: { x: 282, y: 73 },
    lensOn: { ...narrow.lensOn, you: { x: 12, y: 68 }, shopApp: { x: 263, y: 64 } },
    card: { left: 16, value: 80, right: 344, head: 328, rule: 341, row: 26 },
  },
  wide: {
    ...wide,
    lensOn: {
      ...wide.lensOn,
      you: { x: 56, y: 142 },
      yourBank: { x: 190, y: 322 },
      theirBank: { x: 690, y: 322 },
      shopApp: { x: 702, y: 128 },
    },
    card: { left: 288, value: 368, right: 592, head: 295, rule: 314, row: 32 },
  },
}

/** The way a hop goes, as far as the lens if that stands on its receiver: an arrowhead between its rings would be lost. */
export function routeUnder(places: Places, hop: HopFacts, on: Actor): [Point, Point] {
  const [from, to] = routeOf(places, hop)
  if (hop.to !== on) return [from, to]
  const lens = lensStops(places)[ACTORS.indexOf(on)]!
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const [across, down] = [(to.x - from.x) / length, (to.y - from.y) / length]
  // How far along the line the middle of the lens is, and how far beside it.
  const near = (lens.x - from.x) * across + (lens.y - from.y) * down
  const beside = (lens.x - from.x) * down - (lens.y - from.y) * across
  return [from, along([from, to], (near - Math.sqrt(places.lens.outer ** 2 - beside ** 2)) / length)]
}
