import { Callout } from '@/kit/Callout'
import type { Layout } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { figureId } from '@/kit/ids'
import { Arrowhead, Cross } from '@/kit/Mark'
import { Phone } from '@/kit/objects/Phone'
import { alongRay, onEdge, type LayoutReading, type Point } from '@/lib/gps'
import { Camera, Dot, PHONE_WIDTH, SCALE, SCREEN, ScreenMap, TruePlace } from './shapes'
import { NAMES, type Sheet } from './shared'

const CENTRE: Point = { x: 0, y: 0 }
const HALF = { x: SCREEN.width / 2, y: SCREEN.height / 2 }

const add = (a: Point, b: Point, by = 1): Point => ({ x: a.x + b.x * by, y: a.y + b.y * by })
/** Inside the screen of a phone that stands at 0,0, by at least this much. */
const isOnScreen = ({ x, y }: Point, inset = 0) => Math.abs(x) <= HALF.x - inset && Math.abs(y) <= HALF.y - inset
const seen = (outline: readonly Point[]) => outline.filter((point) => isOnScreen(point))

/** Where a signal from a satellite in the world reaches the edge of the phone on a drawing. */
export function rimAt(sky: Sheet, satellite: Point): Point {
  const edge = { x: PHONE_WIDTH / 2, y: PHONE_WIDTH }
  return add(sky, alongRay(satellite, edge, edge))
}

interface MapProps {
  layout: Layout
  /** The middle of the phone on this drawing. */
  at: Point
  reading: LayoutReading
  /** Where the dot is drawn, in metres from the phone. It may be on its way to `reading.fix`. */
  dot: Point
}

/** In `art`: the phone, and the roads and the oval on its screen. Without a fix the whole screen is hatched. */
export function MapScreen({ layout, at, reading, dot }: MapProps) {
  return (
    <Phone {...at} width={PHONE_WIDTH}>
      {reading.verdict === 'no-fix' ? (
        <Hatch name="no-fix">
          <rect {...SCREEN} />
        </Hatch>
      ) : (
        <ScreenMap clip={figureId(1, 'screen', layout.name)} oval={reading.oval} dot={dot} />
      )}
      <Camera />
    </Phone>
  )
}

/** In `marks`: the true place, the dot and their numbers, or a cross when there is no fix. */
export function MapMarks({ layout, at, reading, dot, moved, names }: MapProps & { moved: boolean; names: readonly string[] }) {
  const isWide = layout.name === 'wide'
  if (reading.verdict === 'no-fix')
    return (
      <>
        <Cross at={at} size={24} casing />
        {isWide && <Names at={at} names={names} targets={[]} />}
      </>
    )
  const { oval } = reading
  const place = add(CENTRE, dot, SCALE)
  // The dot has a radius of 6 px, and stays on the screen as a whole.
  const isSeen = isOnScreen(place, 6 / layout.px)
  const edge = { x: HALF.x - 5, y: HALF.y - 5 }
  const pointer = isSeen ? place : alongRay(place, edge, edge)
  const outline = Array.from({ length: 72 }, (_, i) => add(CENTRE, onEdge(oval, dot, i * 5), SCALE))

  return (
    <>
      {isWide ? (
        <Names at={at} names={names} targets={[pointer, meets(outline, ROWS[1]! - at.y), CENTRE]} />
      ) : (
        beside(pointer, place, seen(outline)).map(({ n, balloon, to }) => <Callout key={n} n={n} at={add(at, balloon)} to={add(at, to)} />)
      )}
      <TruePlace at={at} />
      {isSeen ? <Dot at={add(at, place)} live={moved} /> : <Arrowhead at={add(at, pointer)} from={at} className="" />}
    </>
  )
}

/** Where a level line coming from the right meets the oval first, or the point of it that is nearest to the line. */
function meets(outline: readonly Point[], level: number) {
  let met: Point | null = null
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length]!
    if ((a.y - level) * (b.y - level) > 0 || a.y === b.y) continue
    const x = a.x + ((b.x - a.x) * (level - a.y)) / (b.y - a.y)
    if (isOnScreen({ x, y: level }) && (!met || x > met.x)) met = { x, y: level }
  }
  const off = ({ y }: Point) => Math.abs(y - level)
  return met ?? seen(outline).reduce<Point | null>((near, point) => (near && off(near) <= off(point) ? near : point), null)
}

/** The heights of the three names in the wide drawing. */
const ROWS = [168, 222, 276]

/** The three names in the column of the wide drawing, each with a leader to its part if that is on the screen. */
const Names = ({ at, names, targets }: { at: Point; names: readonly string[]; targets: readonly (Point | null)[] }) =>
  names.map((name, i) => {
    const target = targets[i]
    return <Callout key={name} n={i + 1} at={{ x: NAMES.x, y: ROWS[i]! }} to={target ? add(at, target) : undefined} name={name} wrap={NAMES.wrap} />
  })

const WAYS: readonly Point[] = [
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: -1, y: -1 },
  { x: 1, y: 1 },
]
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Balloons beside their parts on the narrow drawing, on the screen and clear of everything else. Those of the dot and of
 * the true place go to opposite sides, so that neither leader runs over the other part. The one of the oval goes where
 * its leader meets the line most squarely. All of it is in drawing units, so that the three leaders are plain lines: a
 * <Callout offset> would place each of them by its style, which costs a phone four times as much as a line does.
 */
function beside(pointer: Point, middle: Point, outline: readonly Point[]) {
  const placed: { n: number; balloon: Point; to: Point }[] = []
  const taken = [CENTRE, pointer]
  const isFree = (balloon: Point) => isOnScreen(balloon, 12) && taken.every((other) => apart(balloon, other) > 20)
  const isClear = (balloon: Point) => isFree(balloon) && outline.every((point) => apart(balloon, point) > 11)
  const put = (n: number, balloon: Point, to: Point) => {
    taken.push(balloon)
    placed.push({ n, balloon, to })
  }
  const putBeside = (n: number, to: Point, away: number) => {
    const towards = (way: Point) => away * (way.x * pointer.x + way.y * pointer.y)
    const places = [...WAYS].sort((a, b) => towards(b) - towards(a)).flatMap((way) => [24, 30].map((by) => add(to, way, by)))
    const balloon = places.find(isClear) ?? places.find(isFree)
    if (balloon) put(n, balloon, to)
  }
  putBeside(1, pointer, 1)
  putBeside(3, CENTRE, -1)

  let best = { square: 0, to: CENTRE, balloon: CENTRE }
  for (const way of WAYS)
    for (const to of outline) {
      const [x, y] = [to.x - middle.x, to.y - middle.y]
      const square = (x * way.x + y * way.y) / Math.hypot(x, y)
      const balloon = add(to, way, 20)
      // Better by a margin, so that two browsers never disagree about which of two equal places came first.
      if (square > best.square + 0.01 && taken.every((other) => apart(to, other) > 14) && isFree(balloon)) best = { square, to, balloon }
    }
  if (best.square) put(2, best.balloon, best.to)
  return placed
}
