import { fmt } from './format'

export interface Point {
  x: number
  y: number
}

/** From the top left corner. */
export interface Rect extends Point {
  width: number
  height: number
}

/** One of the two drawings a stage holds. Sizes are drawing units. */
export interface Layout {
  name: 'wide' | 'narrow'
  width: number
  height: number
  /** CSS pixels to a drawing unit in the smallest window that shows this layout: 0.70 for wide, 1 for narrow. */
  px: number
}

/** The sizes of the two drawings unless a stage says otherwise, and the narrowest that each is shown in CSS pixels. */
const STAGES = { wide: { width: 880, least: 620 }, narrow: { width: 360, least: 360 } }

export const layoutOf = (name: Layout['name'], height: number, width = STAGES[name].width): Layout => ({
  name,
  width,
  height,
  px: STAGES[name].least / width,
})

export const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), most)

/** The multiple of `step`, counted from `from`, that is nearest to a value. */
export const snapTo = (value: number, step: number, from = 0) => from + Math.round((value - from) / step) * step

/** Which of these places is nearest to a point. */
export function nearest(places: readonly Point[], { x, y }: Point) {
  const distances = places.map((place) => Math.hypot(place.x - x, place.y - y))
  return distances.indexOf(Math.min(...distances))
}

/** Where a pointer is on the drawing. The drawing is centred in its box, which can be taller than the drawing is. */
export function toDrawing(
  box: { left: number; top: number; width: number; height: number },
  { width, height }: Layout,
  clientX: number,
  clientY: number,
): Point {
  const scale = width / box.width
  return {
    x: (clientX - box.left) * scale,
    y: height / 2 + (clientY - box.top - box.height / 2) * scale,
  }
}

export const isOnStage = ({ x, y }: Point, { width, height }: Layout) => x >= 0 && x <= width && y >= 0 && y <= height

/** From one value to another, across and down. */
export interface Bounds {
  x: readonly [number, number]
  y: readonly [number, number]
}

/** A size around a handle's point, in CSS pixels, or in drawing units with `units`. `dx` and `dy` move it off the point. */
export interface Box {
  width: number
  height: number
  dx?: number
  dy?: number
  units?: boolean
}

/** Half a touch area, in CSS pixels. The middle of no touch area comes closer than this to the edge of the stage. */
const HALF_TOUCH = 22
/** How far a focus ring reaches out from what it goes round, in CSS pixels: a gap of 2, then 3 of yellow and 1.5 of ink. */
const RING = 6.5

/**
 * Where the point of a handle may be, so that the edge of the stage cuts off neither the touch area nor the focus ring.
 * A look of up to 31 px has its ring inside the touch area. A larger one needs more room than that.
 */
export function reachOnStage({ width, height, px }: Layout, look: Box, touch: Box): Bounds {
  const along = (length: number, size: 'width' | 'height', off: 'dx' | 'dy') => {
    const units = (box: Box, value = 0) => (box.units ? value : value / px)
    const sides = [
      { middle: units(touch, touch[off]), half: HALF_TOUCH / px },
      { middle: units(look, look[off]), half: units(look, look[size]) / 2 + RING / px },
    ]
    return [Math.max(...sides.map(({ middle, half }) => half - middle)), Math.min(...sides.map(({ middle, half }) => length - half - middle))] as const
  }
  return { x: along(width, 'width', 'dx'), y: along(height, 'height', 'dy') }
}

/** How a handle may move. Distances are drawing units. */
export type Move =
  /** Anywhere within bounds. An arrow key moves it by `step`. `snap` keeps it on multiples of the step, counted from the bounds. */
  | { kind: 'free'; step: number; bounds: Bounds; snap?: boolean }
  /** Along one axis, between two ends. */
  | { kind: 'line'; axis: 'x' | 'y'; step: number; from: number; to: number; snap?: boolean }
  /** Between set places, in this order. Right and Down go on. With `up: 'next'`, Up goes on and Down goes back. */
  | { kind: 'stops'; stops: readonly Point[]; up?: 'next' }

/** The nearest place to `wanted` that a handle at `at` may go to. */
export function constrain(move: Move, wanted: Point, at: Point): Point {
  if (move.kind === 'stops') return move.stops[nearest(move.stops, wanted)]!
  const on = (value: number, [from, to]: readonly [number, number]) =>
    clamp(move.snap ? snapTo(value, move.step, from) : value, Math.min(from, to), Math.max(from, to))
  if (move.kind === 'line') return { ...at, [move.axis]: on(wanted[move.axis], [move.from, move.to]) }
  return { x: on(wanted.x, move.bounds.x), y: on(wanted.y, move.bounds.y) }
}

const ARROWS: Record<string, readonly [number, number]> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
}

/** Where a key takes a handle, or undefined if the key is not one of the handle's. `far` is Shift: ten steps, or the last stop. */
export function keyTarget(move: Move, at: Point, key: string, far: boolean): Point | undefined {
  const arrow = ARROWS[key]
  if (move.kind === 'stops') {
    const last = move.stops.length - 1
    if (key === 'Home') return move.stops[0]
    if (key === 'End') return move.stops[last]
    if (!arrow) return undefined
    const way = arrow[0] + arrow[1] * (move.up === 'next' ? -1 : 1)
    return move.stops[far ? (way > 0 ? last : 0) : clamp(nearest(move.stops, at) + way, 0, last)]
  }
  const distance = move.step * (far ? 10 : 1)
  if (move.kind === 'line') {
    const { axis, from, to } = move
    if (key === 'Home') return { ...at, [axis]: from }
    if (key === 'End') return { ...at, [axis]: to }
    if (!arrow) return undefined
    // Along the line an arrow says which way to go. Across it, Right and Up mean "more", as on a slider.
    const way = arrow[axis === 'x' ? 0 : 1] || (arrow[0] - arrow[1]) * Math.sign(to - from)
    return constrain(move, { ...at, [axis]: at[axis] + way * distance }, at)
  }
  if (!arrow) return undefined
  return constrain(move, { x: at.x + arrow[0] * distance, y: at.y + arrow[1] * distance }, at)
}

/**
 * Which way a handle can go from where it is, as a direction of length 1: to the next stop, along its line towards the
 * end that is further off, or towards the middle of where it may go. For the small move that says it can be dragged.
 */
export function wayFrom(move: Move, at: Point): Point {
  const next = () => {
    if (move.kind === 'stops') return move.stops[nearest(move.stops, at) + 1] ?? move.stops.at(-2) ?? at
    if (move.kind === 'line') {
      const { axis, from, to } = move
      return { ...at, [axis]: Math.abs(to - at[axis]) >= Math.abs(from - at[axis]) ? to : from }
    }
    const { x, y } = move.bounds
    return { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2 }
  }
  const { x, y } = next()
  const far = Math.hypot(x - at.x, y - at.y)
  return far < 1 ? { x: 1, y: 0 } : { x: (x - at.x) / far, y: (y - at.y) / far }
}

/**
 * Every number some way from its old value to its new one, 0 to 1. A number that wasn't there before, or isn't one now,
 * has nowhere to come from, so it goes at once.
 */
export const between = (from: Record<string, number>, to: Record<string, number>, progress: number) =>
  Object.fromEntries(
    Object.entries(to).map(([name, value]) => {
      const start = from[name]!
      return [name, Number.isFinite(start) && Number.isFinite(value) ? start + (value - start) * progress : value]
    }),
  )

/** The point some way along a route, from 0 to 1. */
export function along(points: readonly Point[], progress: number): Point {
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i]!.x, point.y - points[i]!.y))
  let left = lengths.reduce((sum, length) => sum + length, 0) * progress
  for (const [i, length] of lengths.entries()) {
    const [from, to] = [points[i]!, points[i + 1]!]
    if (left <= length || i === lengths.length - 1) {
      const share = length ? left / length : 0
      return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
    }
    left -= length
  }
  return points[0]!
}

/** M10 20L30 40, for the `d` of a path. */
export const pathOf = (points: readonly Point[]) => points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${fmt(x)} ${fmt(y)}`).join('')

/** Many round dots as one path. Give the path the class `dots`, which says how large they are. */
export const dotsPath = (points: readonly Point[]) => points.map(({ x, y }) => `M${fmt(x)} ${fmt(y)}h.01`).join('')

/** From a balloon to what it points at: level or upright as far as it has to, then at 45 degrees. */
export function leaderPoints(at: Point, to: Point): Point[] {
  const dx = to.x - at.x
  const dy = to.y - at.y
  const slant = Math.min(Math.abs(dx), Math.abs(dy))
  const turn =
    Math.abs(dx) >= Math.abs(dy)
      ? { x: to.x - Math.sign(dx) * slant, y: at.y }
      : { x: at.x, y: to.y - Math.sign(dy) * slant }
  const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
  return same(turn, at) || same(turn, to) ? [at, to] : [at, turn, to]
}

export const degrees = (from: Point, to: Point) => (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI

/** A label's size in CSS pixels, near enough to decide whether it fits. A character of 13 px Barlow Semi Condensed is 5 to 6 px wide. */
const labelSize = (text: string) => ({ width: text.length * 6 + 8, height: 16 })

/** What an arrow needs beside a value before it stops looking like one, and how far a flipped arrow reaches out, in px. */
const ROOM = 24
const TAIL = 16

export interface DimensionShape {
  /** The line, in one or more pieces. */
  lines: [Point, Point][]
  /** Each arrowhead: where its point is, and where its line comes from. */
  heads: { at: Point; from: Point }[]
  /** The value: a point on the drawing, and which way it stands from there. -1 to 1, 0 is centred. */
  label: { at: Point; toX: number; toY: number }
}

/**
 * Where the parts of a dimension line go. The value stands in a break in the line when there is room for it. When there
 * is not, the arrows move outside and point in, and the value stands beyond one end. A `reach` starts at a point that
 * carries a mark already, so it has no arrowhead there. With `outside` the value stands beyond an end in any case, and
 * the arrows move only when they have no room themselves.
 *
 * It decides by the smallest window that shows the layout, so that the server and every browser agree.
 */
export function dimensionShape(
  from: Point,
  to: Point,
  text: string,
  { px }: Pick<Layout, 'px'>,
  { reach = false, beyond = 'end', outside = false }: { reach?: boolean; beyond?: 'start' | 'end'; outside?: boolean } = {},
): DimensionShape {
  const gap = Math.hypot(to.x - from.x, to.y - from.y)
  const cos = gap ? (to.x - from.x) / gap : 1
  const sin = gap ? (to.y - from.y) / gap : 0
  const along = ({ x, y }: Point, units: number) => ({ x: x + cos * units, y: y + sin * units })
  const { width, height } = labelSize(text)
  // How much of the line a level label covers, whatever the angle of the line.
  const covered = Math.min(width / Math.abs(cos), height / Math.abs(sin))
  const inside = !outside && gap * px >= covered + ROOM

  // Beside the end of the line, the label touches it with a side or a corner and never covers it.
  const beside = (end: Point, way: 1 | -1) => {
    const reachOut = way / Math.max(Math.abs(cos), Math.abs(sin))
    return { at: along(end, (way * 4) / px), toX: cos * reachOut, toY: sin * reachOut }
  }
  const middle = { at: along(from, gap / 2), toX: 0, toY: 0 }

  const flipped = reach ? gap * px < TAIL : !inside && !(outside && gap * px >= ROOM)
  if (!flipped)
    return {
      lines: [[from, to]],
      heads: reach ? [{ at: to, from }] : [{ at: from, from: to }, { at: to, from }],
      label: inside ? middle : reach || beyond === 'end' ? beside(to, 1) : beside(from, -1),
    }
  const before = along(from, -TAIL / px)
  const after = along(to, TAIL / px)
  const far = { at: to, from: after }
  return reach
    ? { lines: [[to, after]], heads: [far], label: beside(after, 1) }
    : {
        lines: [[before, after]],
        heads: [{ at: from, from: before }, far],
        label: beyond === 'end' ? beside(after, 1) : beside(before, -1),
      }
}
