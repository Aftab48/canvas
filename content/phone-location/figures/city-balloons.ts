import { clamp, type Layout } from '@/kit/geometry'
import type { Point } from '@/lib/gps'

// Balloons that find their own place on the map of figure 7, where a walk of a few metres moves everything else. No
// component is in here, and nothing about the city: that is in city-map.ts.
//
// Marks keep their size in pixels while the drawing shrinks, so sizes in pixels are divided by `px`, which gives the
// room they take in the smallest window. In every larger one there is more.

export const add = (a: Point, b: Point, by: number): Point => ({ x: a.x + b.x * by, y: a.y + b.y * by })
export const towards = (a: Point, b: Point, share: number): Point => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share })
export const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export interface Frame {
  x: readonly [number, number]
  y: readonly [number, number]
}

/** The stage without a margin of so many pixels. */
export const inside = ({ width, height, px }: Layout, margin: number): Frame => ({
  x: [margin / px, width - margin / px],
  y: [margin / px, height - margin / px],
})
export const isIn = ({ x, y }: Point, frame: Frame) => x >= frame.x[0] && x <= frame.x[1] && y >= frame.y[0] && y <= frame.y[1]

/** A thick line, or a disc where both ends are one point. All that has to be kept clear is made of these. */
export interface Bar {
  from: Point
  to: Point
  half: number
}

/** How far a point is from the edge of a bar. Under 0 it is inside. */
export function gapTo(point: Point, { from, to, half }: Bar) {
  const way = { x: to.x - from.x, y: to.y - from.y }
  const squared = way.x ** 2 + way.y ** 2
  const share = squared ? clamp(((point.x - from.x) * way.x + (point.y - from.y) * way.y) / squared, 0, 1) : 0
  return apart(point, add(from, way, share)) - half
}

export const isClear = (points: readonly Point[], gap: number, bars: readonly Bar[]) =>
  points.every((point) => bars.every((bar) => gapTo(point, bar) >= gap))

/** Which side of the line through a and b a point is on. */
const sideOf = (a: Point, b: Point, point: Point) => Math.sign((b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x))
export const isCrossedBy = (a: Point, b: Point, { from, to }: Bar) => sideOf(a, b, from) !== sideOf(a, b, to) && sideOf(from, to, a) !== sideOf(from, to, b)

/** What a balloon keeps off. */
export interface Taken {
  /** Words, marks and symbols. Neither a balloon nor its leader touches one. */
  things: Bar[]
  /** The signals, the phone, the dot, and the leaders that are there already. A leader crosses one only if there is no other way. */
  lines: Bar[]
  /** Outlines that a balloon may break, if it has to. */
  ground: readonly Bar[]
}

export interface Place {
  /** The middle of the balloon, and the point that its leader goes to. */
  at: Point
  to: Point
  /** With words beside it, as long as "+44 m": on the right (1) or on the left (-1). */
  side?: 1 | -1
}

/** The eight ways a leader may go, level, upright or at 45 degrees. Clockwise from the upper right, each one unit long. */
export const WAYS: readonly Point[] = [[1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1]].map(([x, y]) => {
  const long = Math.hypot(x!, y!)
  return { x: x! / long, y: y! / long }
})
const RIGHT = WAYS[1]!

/** Bars with sizes in pixels, for a drawing. */
export const barsAt = ({ px }: Pick<Layout, 'px'>) => ({
  disc: (at: Point, half: number): Bar => ({ from: at, to: at, half: half / px }),
  /** For what is wider than it is tall. `across` is from its middle to where its round ends begin. */
  plate: (at: Point, across: number, half: number): Bar => ({ from: add(at, RIGHT, -across / px), to: add(at, RIGHT, across / px), half: half / px }),
})

/** The room of "+44 m" round its middle, as points that have to be 10 px clear. */
export const wordsAt = (at: Point, px: number) => [-11, 0, 11].map((by) => add(at, RIGHT, by / px))

/** Places all round a point, a certain way first and then further off. The leader stops `gap` pixels short of the point. */
export const placesRound = (to: Point, first: number, px: number, gap = 0): Place[] =>
  [34, 42, 54].flatMap((away) =>
    [0, 4, 2, 6, 1, 5, 3, 7].map((turn) => {
      const way = WAYS[(first + turn) % 8]!
      return { at: add(to, way, away / px), to: add(to, way, gap / px) }
    }),
  )

/** A place in sixty-fourths of a unit, which add up without a rounding error: a leader stays at exactly 45 degrees, and two engines write the same one. */
function onGrid({ at, to, side }: Place): Place {
  const snap = ({ x, y }: Point): Point => ({ x: Math.round(x * 64) / 64, y: Math.round(y * 64) / 64 })
  const end = snap(to)
  return { at: add(end, snap(add(at, to, -1)), 1), to: end, side }
}

/**
 * The first of these places that is clear of everything. If none is, the balloon may stand on the outlines of the ground,
 * and after that its leader may cross a signal. Null when there is no such place either. The place is then taken.
 */
export function takePlace(layout: Layout, taken: Taken, places: readonly Place[]): Place | null {
  const { px } = layout
  const { things, lines, ground } = taken
  const middleOfWords = ({ at, side }: Place) => side && add(at, RIGHT, (side * 30) / px)
  const wordsOf = (place: Place) => {
    const middle = middleOfWords(place)
    return middle ? wordsAt(middle, px) : []
  }
  const isOff = (place: Place, bars: readonly Bar[]) => isClear([place.at], 11 / px, bars) && isClear(wordsOf(place), 10 / px, bars)
  /** On top of a wall or the edge of the street, where nobody could see the leader. */
  const runsAlong = ({ at, to }: Place) => ground.some((bar) => [0.5, 1].every((share) => gapTo(towards(at, to, share), bar) < 2 / px))
  /** Up to where it ends, which may be inside the bar: a dot may lie on a satellite or on the phone. */
  const isPast = (place: Place, bar: Bar) =>
    isClear([0.3, 0.45, 0.6, 0.75, 0.9].map((share) => towards(place.at, place.to, share)), 1 / px, [bar]) || gapTo(place.to, bar) <= 0
  const isFree = (place: Place) =>
    [place.at, ...wordsOf(place)].every((point) => isIn(point, inside(layout, 12))) &&
    isOff(place, things) &&
    isOff(place, lines) &&
    !runsAlong(place) &&
    things.every((bar) => isPast(place, bar))
  /** Up to just before its end, which may well be on a line. */
  const crossesNone = (place: Place) =>
    lines.every((line) => (line.half ? isPast(place, line) : !isCrossedBy(place.at, towards(place.at, place.to, 0.85), line)))

  const found =
    places.find((one) => isFree(one) && crossesNone(one) && isOff(one, ground)) ??
    places.find((one) => isFree(one) && crossesNone(one)) ??
    places.find(isFree)
  if (!found) return null
  const place = onGrid(found)
  const { disc, plate } = barsAt(layout)
  const middle = middleOfWords(place)
  // 10 px between two balloons, or they read as a pair.
  things.push(disc(place.at, 17), ...(middle ? [plate(middle, 11, 8)] : []))
  lines.push({ from: place.at, to: place.to, half: 0 })
  return place
}
