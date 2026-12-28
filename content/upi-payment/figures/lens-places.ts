import { along, type Layout, type Point } from '@/kit/geometry'
import { ACTORS, type Actor, type HopFacts } from '@/lib/upi'
import { lensStops, partyPlaces, routeOf, type Places } from './places'

const { narrow, wide } = partyPlaces(8)

/**
 * The party map under the lens of figures 3 and 4.
 *
 * The lens stands a little off the middle of some parties, or its rings would run through their names and through the @ on
 * the address book. When narrow the book is 5 units nearer to its bank for that, because the lens can't come any nearer to
 * the speaker.
 */
export const LENS_MAP: Record<Layout['name'], Places> = {
  narrow: {
    ...narrow,
    book: { x: 282, y: 73 },
    lensOn: { ...narrow.lensOn, you: { x: 12, y: 68 }, shopApp: { x: 263, y: 64 } },
  },
  wide: {
    ...wide,
    lensOn: {
      ...wide.lensOn,
      you: { x: 56, y: 137 },
      yourBank: { x: 190, y: 322 },
      theirBank: { x: 690, y: 322 },
      shopApp: { x: 702, y: 128 },
    },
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

/** How far each party's picture reaches to either side of its point, and up and down. Your finger's point is its left end. */
const PICTURES: Record<Actor, [across: number, down: number]> = {
  you: [36, 11],
  app: [28, 56],
  switch: [28, 28],
  yourBank: [28, 24],
  theirBank: [28, 24],
  shopApp: [28, 24],
}

/** The same for its number, and when wide for the number and the name, in units of that drawing. */
const NAMES: Record<Layout['name'], [across: number, down: number]> = { narrow: [9, 9], wide: [85, 13] }

/** What a finger covers around its point, in CSS pixels. */
const FINGER = 22

/** The party that a tap means: on its picture, its number or its name, or a finger's width beside one of them. */
export function partyTapped(places: Places, { name, px }: Pick<Layout, 'name' | 'px'>, point: Point): Actor | null {
  const { scale, parties, names } = places
  const outside = (middle: Point, across: number, down: number) =>
    Math.hypot(Math.max(Math.abs(point.x - middle.x) - across, 0), Math.max(Math.abs(point.y - middle.y) - down, 0))
  const distances = ACTORS.map((actor, i) => {
    const [across, down] = PICTURES[actor]
    return Math.min(outside(parties[actor], across * scale, down * scale), outside(names[i]!.at, ...NAMES[name]))
  })
  const nearest = Math.min(...distances)
  return nearest <= FINGER / px ? ACTORS[distances.indexOf(nearest)]! : null
}
