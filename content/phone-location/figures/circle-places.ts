import { distance, ontoLine, type Point } from '@/lib/gps'
import { NAMES } from './shared'

// Where the numbers of figure 2 stand. The satellite can go nearly anywhere, and its circle with it, so the places are
// picked for each drawing as it comes. All of it is in drawing units.

/** What a drawing shows: the satellite, the phone, and the five other places on the circle. */
export interface Scene {
  satellite: Point
  phone: Point
  others: readonly Point[]
}

/** A balloon beside a phone, and the corner of that phone where its leader ends. */
export interface Beside {
  balloon: Point
  to: Point
}

const WAYS: readonly Point[] = [
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: 1 },
]

/** The four places for a balloon beside a phone on the circle, from the one furthest outside it to the one furthest inside. */
function around(phone: Point, satellite: Point): Beside[] {
  const outward = (way: Point) => (phone.x - satellite.x) * way.x + (phone.y - satellite.y) * way.y
  const step = (way: Point, by: number) => ({ x: phone.x + way.x * by, y: phone.y + way.y * by })
  return [...WAYS].sort((a, b) => outward(b) - outward(a)).map((way) => ({ balloon: step(way, 24), to: step(way, 6) }))
}

/** On the narrow drawing, 360 by 440, by this much. */
const isInside = ({ x, y }: Point, across: number, up: number) => x >= across && x <= 360 - across && y >= up && y <= 440 - up

/** Whether a balloon keeps off something of this size, given from its middle to its edges. */
const isOff = (balloon: Point, { x, y }: Point, across: number, up: number) =>
  Math.abs(balloon.x - x) > across + 10 || Math.abs(balloon.y - y) > up + 10

/**
 * The balloons of the narrow drawing. The one of the phone goes outside the circle, where nothing else can be. The other
 * goes to a dashed phone, outside the circle too if there is room, and is missing only when no dashed phone shows.
 */
export function balloons({ satellite, phone, others }: Scene): [Beside, Beside | undefined] {
  const [first] = around(phone, satellite) as [Beside]
  const radius = distance(satellite, phone)
  const value = { x: (satellite.x + phone.x) / 2, y: (satellite.y + phone.y) / 2 }
  const isFree = ({ balloon }: Beside) =>
    isInside(balloon, 12, 12) &&
    distance(balloon, first.balloon) > 21 &&
    Math.abs(distance(balloon, satellite) - radius) > 12 &&
    distance(balloon, ontoLine(balloon, satellite, phone, Infinity)) > 11 &&
    isOff(balloon, satellite, 24, 11) &&
    isOff(balloon, value, 20, 8) &&
    [phone, ...others].every((other) => isOff(balloon, other, 6, 12))
  const places = [1, 2, 0, 3, 4]
    .map((i) => others[i]!)
    .filter((other) => isInside(other, 6, 12))
    .map((other) => around(other, satellite))
  return [first, [0, 1, 2, 3].flatMap((rank) => places.map((place) => place[rank]!)).find(isFree)]
}

/** The heights of the two names in the wide drawing. At rest each is level with its part. */
export const ROWS = [341, 141] as const

/** Whether a dashed phone on the wide drawing lies on one of the names, which run to its right-hand edge. */
export const isOnName = ({ x, y }: Point) => x > NAMES.x - 25 && ROWS.some((row) => Math.abs(y - row) < 30)

const furthestRight = (places: readonly Point[]) =>
  places.reduce<Point | undefined>((right, place) => (right && right.x >= place.x ? right : place), undefined)

/**
 * The dashed phone on the wide drawing for the leader of the second name: the furthest right, so that the leader crosses
 * little. One that stands higher than the first name comes first, because the leader has to cross the other one to get
 * lower. Low down at the right a dashed phone is out of reach, behind the first balloon.
 */
export function pointedAt(others: readonly Point[]) {
  const within = others.filter(
    ({ x, y }) => x >= 9 && x <= NAMES.x - 30 && y >= 17 && y <= 440 - 17 && y - (NAMES.x - x) <= ROWS[0] - 20,
  )
  return furthestRight(within.filter(({ y }) => y <= ROWS[0] - 20)) ?? furthestRight(within)
}
