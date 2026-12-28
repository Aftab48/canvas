import { along, leaderPoints, type Layout } from '@/kit/geometry'
import { alongRay, distance, ontoLine, type Point } from '@/lib/gps'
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
    distance(balloon, first.balloon) > 28 &&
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

/**
 * Whether a dashed phone is drawn on the wide drawing. One that would lie on a name isn't, and neither is one on the leader
 * of the first name, which would then seem to name it.
 */
export const isShown = ({ x, y }: Point, phone: Point) =>
  !(x > NAMES.x - 25 && Math.abs(y - ROWS[1]) < 30) && !(x > phone.x && Math.abs(y - ROWS[0]) < (x > NAMES.x - 25 ? 30 : 17))

type Line = readonly [Point, Point]

/** Which side of a line a point is on. */
const side = ([a, b]: Line, { x, y }: Point) => Math.sign((b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x))
const isCrossed = (a: Line, b: Line) => side(a, b[0]) * side(a, b[1]) < 0 && side(b, a[0]) * side(b, a[1]) < 0
/** The two diagonals of a part. Whatever runs through the part crosses one of them. */
const across = ({ x, y }: Point, half: Point): Line[] => [
  [{ x: x - half.x, y: y - half.y }, { x: x + half.x, y: y + half.y }],
  [{ x: x - half.x, y: y + half.y }, { x: x + half.x, y: y - half.y }],
]

/**
 * Where the leader of the second name ends on the wide drawing: at the dashed phone that it reaches over the fewest other
 * things, and of those the furthest right. It comes to a dashed phone from the right, or from above to one that stands
 * under its balloon.
 */
export function pointedAt({ satellite, phone, others }: Scene) {
  const balloon = { x: NAMES.x, y: ROWS[1] }
  const shown = others.filter((other) => other.x >= 9 && other.y >= 17 && other.y <= 440 - 17 && isShown(other, phone))
  const [best] = shown
    .filter(({ x, y }) => x <= NAMES.x - 9 || (x <= NAMES.x + 8 && y > balloon.y))
    .map((other) => {
      const to = other.x <= NAMES.x - 9 ? { x: other.x + 8, y: other.y } : { x: NAMES.x, y: other.y - 16 }
      const inTheWay: Line[] = [
        ...across(satellite, { x: 36, y: 17 }),
        ...[phone, ...shown].filter((it) => it !== other).flatMap((it) => across(it, { x: 9, y: 17 })),
        [satellite, phone],
        [{ x: NAMES.x, y: ROWS[0] }, phone],
      ]
      const points = leaderPoints(balloon, to)
      const crossed = inTheWay.filter((line) => points.some((point, i) => i > 0 && isCrossed([points[i - 1]!, point], line)))
      return { to, crossed: crossed.length }
    })
    .sort((a, b) => a.crossed - b.crossed || b.to.x - a.to.x)
  return best?.to
}

/**
 * How far the line between the satellite and the phone stays from the middle of each: half of it, and enough for the
 * arrowhead to lie clear. `hub` is for the round hub, which reaches further than the panels where the line comes in steeply.
 * They keep their size in pixels, so on most screens the gap is a little wider.
 */
const CLEAR: Record<Layout['name'], { satellite: Point; hub: number; phone: Point }> = {
  narrow: { satellite: { x: 26, y: 14 }, hub: 14, phone: { x: 8, y: 14 } },
  wide: { satellite: { x: 33, y: 11 }, hub: 16, phone: { x: 10.5, y: 19 } },
}

/** The line between the satellite and the phone, from the edge of the one to the edge of the other. */
export function between({ satellite, phone }: Scene, layout: Layout['name']): Line {
  const clear = CLEAR[layout]
  const leave = (from: Point, to: Point, half: Point, least: number) => {
    const edge = alongRay({ x: to.x - from.x, y: to.y - from.y }, half, half)
    return along([from, to], Math.max(least, Math.hypot(edge.x, edge.y)) / distance(from, to))
  }
  return [leave(satellite, phone, clear.satellite, clear.hub), leave(phone, satellite, clear.phone, 0)]
}
