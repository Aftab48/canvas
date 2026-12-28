import type { Layout } from '@/kit/geometry'
import { onEdge, towards, type Ellipse, type Point, type RingArc, type RingReading } from '@/lib/gps'
import { aroundAt, RINGS, type Ring } from './bunch-state'
import { toStage } from './shared'

// Where the parts of figure 6 stand on a drawing, so that they keep off each other while the satellites go round.

const PHONE: Point = { x: 0, y: 0 }

/** Which way the oval is longest, from -90 to 90. Nearly round, it has no long way, so its reach is drawn level. */
const longWay = ({ semiMajor, semiMinor, angle }: Ellipse) => (semiMinor > 0.9 * semiMajor ? 0 : angle)

/** The way to the end of the oval that lies away from the satellites, where nothing else stands between it and the ring. */
function reachWay(oval: Ellipse, { from, to }: RingArc) {
  const way = longWay(oval)
  const towardsThem = Math.cos(((way - (from + to) / 2) * Math.PI) / 180)
  // Just as far from them either way, it goes left.
  return towardsThem < -0.01 ? way : way + 180
}

/** An arrow this long, in CSS pixels, points at the end of an oval that is too small to hold one. */
const ARROW = 16

/** Whether a point is clear of a value that is written round `at`. */
const isClear = (at: Point, across: number, down: number) => (point: Point) =>
  Math.abs(point.x - at.x) > across || Math.abs(point.y - at.y) > down

export function placesOn({ name, px }: Pick<Layout, 'name' | 'px'>, { oval, readings }: RingReading, covered: RingArc) {
  const ring = RINGS[name]
  /** CSS pixels to drawing units, in the smallest window that shows this drawing. */
  const units = (pixels: number) => pixels / px
  const way = reachWay(oval, covered)
  const reach = oval.radius * ring.scale
  const tip = aroundAt(ring, way, reach)
  const isShort = reach < units(ARROW)
  const reachFrom = isShort ? aroundAt(ring, way, reach + units(ARROW)) : { x: ring.x, y: ring.y }

  const specks = readings.map((at) => toStage(ring, at))
  const rim = [-12, -8, -4, 0, 4, 8, 12].map((off) => toStage(ring, onEdge(oval, PHONE, way + off)))
  // The balloons stand on both sides of the oval, square to it or within 45 degrees of that, clear of its reach.
  const side = longWay(oval) < 0 ? -1 : 1
  const edge = toStage(ring, onEdge(oval, PHONE, side < 0 ? 45 : 135))
  const balloons = [
    { x: ring.x + side * units(34), y: ring.y - units(34) },
    { x: edge.x - side * units(24), y: edge.y + units(24) },
  ] as const
  // Half of "67 m" is 13 px wide and 8 high, and the paper behind it another 4 wider. A balloon takes 9 px more. A reading
  // right beside the value would look like the thing that it measures.
  const isFree = (at: Point) =>
    specks.every(isClear(at, units(25), units(9))) &&
    rim.every(isClear(at, units(17), units(9))) &&
    balloons.every(isClear(at, units(27), units(18)))

  return {
    /** The angle of the oval. At rest it is a circle, whose angle is a rounding error that no two browsers agree on. */
    turn: oval.semiMajor - oval.semiMinor < 0.01 ? 0 : oval.angle,
    /** The arrow that says how far the oval reaches. From outside, pointing in, when the oval has no room for one. */
    reach: { from: reachFrom, to: tip },
    /** The middle of the value that goes with it. */
    reachValue: beyond(isShort ? reachFrom : tip, towards(way, 1), units, isFree),
    /** The middle of the degrees covered. */
    degrees: onArc(ring, covered.spaces, aroundAt(ring, way + 180, reach), units),
    specks,
    /** The balloons of the true place and of the oval, and where the leader of the second one ends. */
    balloons,
    edge,
  }
}

/** On the arc, in the widest space between two satellites in which the value doesn't cover the end of the oval. */
function onArc(ring: Ring, spaces: readonly number[], end: Point, units: (pixels: number) => number) {
  const places = spaces.map((angle) => aroundAt(ring, angle, ring.arc))
  return places.find((place) => isClear(place, units(20), units(12))(end)) ?? places[0]!
}

/** In line with an arrow and 4 px beyond its end, or as little to one side of that as it takes to be free, or else 8 px further on. */
function beyond(end: Point, way: Point, units: (pixels: number) => number, isFree: (at: Point) => boolean): Point {
  const out = 4 + Math.min(14 / Math.abs(way.x), 8 / Math.abs(way.y))
  const places = [out, out + 8].flatMap((on) =>
    [0, -4, 4, -8, 8, -12, 12, -16, 16, -20, 20].map((aside) => ({
      x: end.x + units(way.x * on - way.y * aside),
      y: end.y + units(way.y * on + way.x * aside),
    })),
  )
  return places.find(isFree) ?? places[0]!
}
