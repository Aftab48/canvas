import { clamp, dimensionShape, pathOf, type Layout, type Rect } from '@/kit/geometry'
import type { Building, CityReading, Ellipse, Point, Signal } from '@/lib/gps'
import { add, apart, barsAt, gapTo, inside, isClear, isCrossedBy, isIn, placesRound, takePlace, towards, WAYS, wordsAt, type Bar, type Frame, type Place, type Taken } from './city-balloons'
import { CITY, ROUGH_REACH, SHEETS, START, STREET } from './city-state'
import { toStage, type Sheet } from './shared'

// Where everything in figure 7 goes on a drawing, worked out from what the phone hears. No component is in here, so that
// tests/gps/city-map.test.ts can walk the phone everywhere and see that nothing lies on anything else.

type Name = Layout['name']

/** The satellites are far outside the map, so each is drawn where its signal comes in over this frame. */
const FRAMES: Record<Name, Frame> = {
  narrow: { x: [26, 334], y: [14, 406] },
  wide: { x: [36, 844], y: [18, 422] },
}

/** Where the way from a point inside a frame to one outside it leaves the frame. */
export function leaves(from: Point, to: Point, { x, y }: Frame): Point {
  const share = (start: number, end: number, [low, high]: readonly [number, number]) =>
    end < low ? (low - start) / (end - start) : end > high ? (high - start) / (end - start) : 1
  return towards(from, to, Math.min(share(from.x, to.x, x), share(from.y, to.y, y)))
}

/** One unit on the way from one point to another. */
const oneWay = (from: Point, to: Point) => towards({ x: 0, y: 0 }, add(to, from, -1), 1 / apart(from, to))

/** A building on a drawing. */
export function onSheet(sheet: Sheet, { x, y, width, height }: Building): Rect {
  const [a, b] = [toStage(sheet, { x, y }), toStage(sheet, { x: x + width, y: y + height })]
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) }
}

/** The two edges of the street, from one edge of the stage to the other and beyond. */
export const streetOn = (sheet: Sheet) => STREET.map((y) => [toStage(sheet, { x: -200, y }), toStage(sheet, { x: 600, y })] as const)

export interface DrawnSignal {
  state: Signal['state']
  /** From the satellite as it is drawn to the phone, or to the wall that stops it. A point between is a bounce. */
  points: readonly [satellite: Point, ...Point[]]
}

export const signalsOn = (name: Name, signals: readonly Signal[]): DrawnSignal[] =>
  signals.map(({ state, path }) => {
    const [satellite, next, ...rest] = path.map((point) => toStage(SHEETS[name], point)) as [Point, Point, ...Point[]]
    return { state, points: [leaves(next, satellite, FRAMES[name]), next, ...rest] }
  })

/** How far from the middle of the phone a signal ends, in pixels: just outside its disc, where a dash of the line begins. */
const RIM = 19

/** One path for all of them. A signal that comes off a wall too close to the phone to leave room for its arrowhead has none. */
function headsOn(drawn: readonly DrawnSignal[], px: number) {
  const heads = drawn.flatMap(({ state, points }) => {
    const [from, phone] = points.slice(-2) as [Point, Point]
    const leg = apart(from, phone)
    if (state === 'blocked' || leg * px < RIM + 8) return []
    const [x, y] = [(from.x - phone.x) / leg, (from.y - phone.y) / leg]
    const tip = { x: x * RIM, y: y * RIM }
    const arm = (side: 1 | -1) => add(tip, { x: x - y * side, y: y + x * side }, 6 * Math.SQRT1_2)
    return pathOf([arm(1), tip, arm(-1)])
  })
  return heads.join('')
}

/** The number of the late signal that went the longest way round, or -1. Only its detour is written out. */
export const longestDetour = (signals: readonly Signal[]) =>
  signals.reduce((most, { extra }, i) => (extra > (signals[most]?.extra ?? 0) ? i : most), -1)

export interface Pointer extends Place {
  n: number
}

export interface CityMap {
  phone: Point
  signals: readonly DrawnSignal[]
  /** The arrowheads round the phone, as a path in pixels from its middle. */
  heads: string
  /** How much further the latest signal went, in metres, and where the narrow drawing writes it. */
  detour: { extra: number; at: Point | null } | null
  /** The dot, or if that is off the stage the point of an arrow near the edge that shows the way to it. */
  dot: { at: Point; isSeen: boolean } | null
  /** From the edge of the phone to the edge of the dot, where the miss fits into the line. */
  miss: { from: Point; to: Point } | null
  balloons: readonly Pointer[]
}

/** Inside the building that a signal came off, as near to the bounce as "+44 m" finds room. */
function detourOn({ x, y, width, height }: Rect, bounce: Point, taken: readonly Bar[]) {
  const near = { x: clamp(bounce.x, x + 24, x + width - 24), y: clamp(bounce.y, y + 14, y + height - 14) }
  const middle = { x: x + width / 2, y: y + height / 2 }
  const places = [near, { x: middle.x, y: near.y }, { x: near.x, y: y + 14 }, { x: near.x, y: y + height - 14 }, middle]
  return places.find((at) => isClear(wordsAt(at, 1), 10, taken)) ?? near
}

/**
 * The whole drawing. Four balloons stand beside their parts: 1 the dot, 2 the late signal that went the longest way
 * round, 3 a blocked signal, 4 the circle of the rough place. One that finds no free place is left out.
 *
 * The detour stands on the building that the signal came off. In the wide drawing at 620 px two of those are narrower
 * than the words, so there it stands beside balloon 2.
 *
 * @param printed The miss as it is written on the drawing.
 */
export function mapOn(layout: Layout, { signals: received, rough, dot: found }: CityReading, where: Point, printed: string): CityMap {
  const { name, px } = layout
  const sheet = SHEETS[name]
  const { disc, plate } = barsAt(layout)
  const signals = signalsOn(name, received)
  const phone = toStage(sheet, where)
  const home = toStage(sheet, START.phone)
  const buildings = CITY.buildings.map((building) => onSheet(sheet, building))
  const satellites = signals.map(({ points }) => plate(points[0], 13, 11))
  const crosses = signals.filter(({ state }) => state === 'blocked').map(({ points }) => points[1]!)

  /** On the way to a dot that is off the stage, as near the edge as the satellites leave room. */
  function arrowTo(away: Point) {
    const edge = leaves(phone, away, inside(layout, 12))
    const steps = [0, 10, 20, 30, 40, 50, 60].map((step) => add(edge, oneWay(edge, phone), step / px))
    return steps.find((at) => isClear([at], 6 / px, satellites)) ?? edge
  }
  const place = found && toStage(sheet, found.at)
  const isSeen = !!place && isIn(place, inside(layout, 6))
  const dot = place && { at: isSeen ? place : arrowTo(place), isSeen }

  /** Between the edges of the two, or null where that is too short for the value: the kit would put its arrows on them. */
  function missTo(at: Point) {
    if (apart(phone, at) * px < 40) return null
    const way = oneWay(phone, at)
    const line = { from: add(phone, way, 17 / px), to: add(at, way, -6 / px) }
    const { label } = dimensionShape(line.from, line.to, printed, layout)
    return label.toX || label.toY ? null : line
  }
  const miss = place && isSeen ? missTo(place) : null

  const oval = found ? barsRound(ringOn(sheet, found.oval, found.at)) : []
  const taken: Taken = {
    things: [
      ...(dot && !isSeen ? [disc(dot.at, 6)] : []),
      ...(miss ? [plate(towards(miss.from, miss.to, 0.5), 11, 8)] : []),
      ...crosses.map((cross) => disc(cross, 6)),
      ...satellites,
    ],
    lines: [
      disc(phone, 17),
      ...(dot ? [disc(dot.at, 6)] : []),
      ...(miss ? [{ ...miss, half: 0 }] : []),
      ...signals.flatMap(({ points }) => points.slice(1).map((to, i): Bar => ({ from: points[i]!, to, half: 0 }))),
    ],
    ground: [
      ...(apart(home, phone) ? [disc(home, 17)] : []),
      ...streetOn(sheet).map(([from, to]) => ({ from, to, half: 0 })),
      ...buildings.flatMap((building) => barsRound(cornersOf(building))),
      ...oval,
      ...(rough ? barsRound(ringOn(sheet, { semiMajor: ROUGH_REACH, semiMinor: ROUGH_REACH, angle: 0 }, rough)) : []),
    ],
  }
  const late = longestDetour(received)
  let written: Point | null = null
  if (late >= 0 && name === 'narrow') {
    written = detourOn(buildings[received[late]!.reflectedBy!]!, signals[late]!.points[1]!, [...taken.things, ...taken.lines])
    taken.things.push(plate(written, 11, 8))
  }

  const balloons: Pointer[] = []
  const put = (n: number, places: readonly Place[]) => {
    const one = takePlace(layout, taken, places)
    if (one) balloons.push({ n, ...one })
    return !!one
  }
  if (dot) put(1, placesRound(dot.at, name === 'wide' ? 6 : 4, px))
  if (late >= 0) put(2, placesAlong(signals[late]!.points as [Point, Point], name === 'wide' ? [1, -1] : [undefined], px))
  // A cross on the wall that the phone leans on comes last: its leader would start on the phone.
  const isUnderPhone = (cross: Point) => apart(cross, phone) * px < 17 + 7
  put(3, [...crosses].sort((a, b) => +isUnderPhone(a) - +isUnderPhone(b)).flatMap((cross) => placesRound(cross, 4, px, 7)))
  if (rough) {
    const [middle, reach] = [toStage(sheet, rough), ROUGH_REACH * sheet.scale]
    const ways = [6, 0, 4, 2, 7, 5, 3, 1].map((i) => WAYS[i]!)
    const places = [22, -22, 36].flatMap((away) => ways.map((way) => ({ at: add(middle, way, reach + away / px), to: add(middle, way, reach) })))
    // Where the oval runs beside the circle, a leader could be taken to point at either.
    const isPlain = ({ at, to }: Place) => oval.every((bar) => gapTo(to, bar) > 10 / px && !isCrossedBy(at, to, bar))
    // In a corner of the map there may be no room straight out or in from the circle.
    if (!put(4, places.filter(isPlain)) && !put(4, places)) put(4, ways.flatMap((way) => placesRound(add(middle, way, reach), WAYS.indexOf(way), px)))
  }
  return { phone, signals, heads: headsOn(signals, px), detour: late < 0 ? null : { extra: received[late]!.extra, at: written }, dot, miss, balloons }
}

/** Beside the first leg of a signal, as square to it as a leader can be. Words go behind the balloon if there is room, as they do elsewhere. */
function placesAlong([from, to]: readonly [Point, Point], sides: readonly Place['side'][], px: number): Place[] {
  const leg = add(to, from, -1)
  const square = (way: Point) => Math.abs(way.x * leg.y - way.y * leg.x)
  const ways = [...WAYS].sort((a, b) => square(b) - square(a)).slice(0, 4)
  return sides.flatMap((side) =>
    [0.5, 0.4, 0.6, 0.3, 0.7].flatMap((share) => {
      const on = towards(from, to, share)
      return ways.map((way) => ({ at: add(on, way, 26 / px), to: on, side }))
    }),
  )
}

const cornersOf = ({ x, y, width, height }: Rect): Point[] => [
  { x, y },
  { x: x + width, y },
  { x: x + width, y: y + height },
  { x, y: y + height },
]

/** The outline of an oval on a drawing, as 24 points, spread so that no stretch of a long and narrow one is left without any. */
function ringOn(sheet: Sheet, { semiMajor, semiMinor, angle }: Pick<Ellipse, 'semiMajor' | 'semiMinor' | 'angle'>, at: Point) {
  const turn = (angle * Math.PI) / 180
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  return ROUND.map(([x, y]) => toStage(sheet, { x: at.x + x * semiMajor * cos - y * semiMinor * sin, y: at.y + x * semiMajor * sin + y * semiMinor * cos }))
}
const ROUND = Array.from({ length: 24 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)] as const)

const barsRound = (ring: readonly Point[]): Bar[] => ring.map((from, i) => ({ from, to: ring[(i + 1) % ring.length]!, half: 0 }))
