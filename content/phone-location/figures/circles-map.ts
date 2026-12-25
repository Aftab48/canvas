import { clamp, isOnStage, leaderPoints, type Layout } from '@/kit/geometry'
import { distance, type CrossingsReading, type Point } from '@/lib/gps'
import { SHEETS, type State } from './circles-state'
import { NAMES, toStage } from './shared'

// Where everything stands on the two drawings of figure 3. Symbols, letters and values keep their size in CSS pixels, so
// they are laid out for the smallest window, where they are most in each other's way.

/** The heights that the two names of the wide drawing may have. They stand at the first unless something is in the way of their leaders. */
const ROWS = { crossing: [28, 76, 124], phone: [300, 250, 200, 350, 400] }
/** The column of the names begins here, so the wide drawing marks no place beyond it. */
const COLUMN = 632
const edgeOn = ({ name, width }: Layout) => (name === 'wide' ? COLUMN : width)

/** The line from a satellite to the phone, between the edges of their two symbols. */
export interface Span {
  from: Point
  to: Point
  /** It has room for an arrowhead at each end. */
  isLong: boolean
}

function spanBetween(satellite: Point, phone: Point, { px, name }: Layout): Span {
  const length = distance(satellite, phone)
  const way = { x: (phone.x - satellite.x) / length, y: (phone.y - satellite.y) / length }
  const along = (units: number) => ({ x: satellite.x + way.x * units, y: satellite.y + way.y * units })
  // About as many drawing units as a pixel takes in the usual windows, so that the tips meet the symbols or stop just short.
  const unit = name === 'wide' ? 1.3 : 0.95
  // Round the hub, or past the end of a panel.
  const hub = unit * Math.max(11.5, Math.min(24 / Math.abs(way.x), 10 / Math.abs(way.y)))
  const disc = unit * 17.5
  return { from: along(hub), to: along(length - disc), isLong: (length - hub - disc) * px > 14 }
}

/** The things themselves and the lines between them. `crossing` is null where the drawing doesn't reach. */
export function placesOn(layout: Layout, { places }: State, { second }: CrossingsReading) {
  const [a, b, c, phone, crossing] = [...places, second].map((place) => toStage(SHEETS[layout.name], place)) as [Point, Point, Point, Point, Point]
  const satellites = [a, b, c] as const
  const isSeen = isOnStage(crossing, layout) && crossing.x < edgeOn(layout)
  return { satellites, phone, crossing: isSeen ? crossing : null, spans: satellites.map((satellite) => spanBetween(satellite, phone, layout)) }
}

/** The endless line through two places, as far as any drawing shows it. */
export function endless(a: Point, b: Point): [Point, Point] {
  const far = 1000 / distance(a, b)
  return [
    { x: a.x - (b.x - a.x) * far, y: a.y - (b.y - a.y) * far },
    { x: a.x + (b.x - a.x) * far, y: a.y + (b.y - a.y) * far },
  ]
}

type Line = Pick<Span, 'from' | 'to'>

function offLine(at: Point, { from, to }: Line) {
  const [x, y] = [to.x - from.x, to.y - from.y]
  const share = clamp(((at.x - from.x) * x + (at.y - from.y) * y) / (x * x + y * y || 1), 0, 1)
  return distance(at, { x: from.x + share * x, y: from.y + share * y })
}

type Offsets = readonly (readonly [x: number, y: number])[]
/** Where a balloon may stand beside the phone. The first is the gap that the circles and the lines leave at rest. */
const BY_PHONE: Offsets = [[-32, 32], [40, 0], [32, 32], [32, -32], [-32, -32], [0, 40], [0, -40], [-40, 0]]
/** The stroke across a dashed phone runs from upper left to lower right, so no leader comes from there. */
const BY_CROSSING: Offsets = [[-34, 0], [34, 0], [-26, 26], [26, -26], [0, -38], [0, 38]]
/** Where a value may stand along its line, and beside a satellite too near the phone to have it there. */
const ALONG = [0.5, 0.42, 0.34, 0.6, 0.27, 0.7]
const BY_SATELLITE: Offsets = [[0, -27], [0, 27], [52, 0], [-52, 0]]
/** Where a circle may carry its letter, in degrees from where it passes the phone. */
const ROUND = [35, -35, 55, -55, 75, -75, 100, -100, 130, -130, 160, 22, -22, 14, -14]

interface Size {
  width: number
  height: number
}

/** What a value on its line leaves to each arrowhead, in pixels. */
const ARROW = 10
const BALLOON: Size = { width: 18, height: 18 }
/** With air on both sides, or a letter beside a value would read as part of it. */
const LETTER: Size = { width: 26, height: 16 }
/** The kit reckons with 6 px for a character. */
const valueSize = (text: string): Size => ({ width: text.length * 6 + 4, height: 16 })

/** Puts the values, the letters and the balloons clear of the symbols and of each other, and of the lines where that can be. */
export function arrange(layout: Layout, state: State, reading: CrossingsReading, values: readonly string[]) {
  const { ranges } = reading
  const { satellites, phone, crossing, spans } = placesOn(layout, state, reading)
  const { scale } = SHEETS[layout.name]
  const right = edgeOn(layout)
  const unit = 1 / layout.px

  const taken: (Point & Size)[] = satellites.map((at) => ({ ...at, width: 48, height: 22 }))
  taken.push({ ...phone, width: 34, height: 34 })
  if (crossing) taken.push({ ...crossing, width: 14, height: 26 })

  const leaders: Line[] = []
  /** In the wide drawing: the place of a name whose leader passes the other symbols by, or else its first row. */
  function nameOf(rows: readonly number[], target: Point | null, others: readonly (Point | null)[]) {
    const leaderFrom = (y: number) => {
      const bends = target ? leaderPoints({ x: NAMES.x, y }, target) : []
      return bends.slice(1).map((to, i) => ({ from: bends[i]!, to }))
    }
    const y = rows.find((y) => leaderFrom(y).every((line) => others.every((at) => !at || offLine(at, line) > 20 * unit))) ?? rows[0]!
    leaders.push(...leaderFrom(y))
    return { x: NAMES.x, y }
  }
  const names = layout.name === 'wide' && {
    phone: nameOf(ROWS.phone, phone, [...satellites, crossing]),
    // From below it, the leader and the stroke across the dashed phone would read as one line.
    crossing: nameOf(ROWS.crossing.filter((y, i) => !i || !crossing || y <= crossing.y), crossing, [...satellites, phone]),
  }

  /** The first of these places that is free, and better one that stays `clear` px off every line but its own. */
  function put(places: readonly Point[], size: Size, clear: number, own?: number) {
    const [x, y] = [(size.width / 2) * unit, (size.height / 2) * unit]
    const free = places.filter(
      (at) =>
        at.x > x &&
        at.x < right - x &&
        at.y > y &&
        at.y < layout.height - y &&
        taken.every(
          (other) => Math.abs(at.x - other.x) > x + (other.width / 2 + 2) * unit || Math.abs(at.y - other.y) > y + (other.height / 2 + 2) * unit,
        ),
    )
    const isClear = (at: Point) =>
      satellites.every(
        (satellite, i) =>
          i === own || Math.min(offLine(at, spans[i]!), Math.abs(distance(at, satellite) - ranges[i]! * scale)) > clear * unit,
      ) && leaders.every((leader) => offLine(at, leader) > clear * unit)
    const at = free.find(isClear) ?? free[0]
    if (at) taken.push({ ...at, ...size })
    return at
  }
  const beside = ({ x, y }: Point, offsets: Offsets) => offsets.map(([dx, dy]) => ({ x: x + dx * unit, y: y + dy * unit }))

  /** On the line if an arrow is left on each side of it. */
  function valueOf({ from, to }: Span, i: number) {
    const size = valueSize(values[i]!)
    const [x, y] = [to.x - from.x, to.y - from.y]
    const least = (Math.min(size.width / Math.abs(x), size.height / Math.abs(y)) / 2) * unit + (ARROW * unit) / Math.hypot(x, y)
    const on = ALONG.filter((share) => share >= least && share <= 1 - least).map((share) => ({ x: from.x + x * share, y: from.y + y * share }))
    return put([...on, ...beside(satellites[i]!, BY_SATELLITE)], size, 14, i)
  }

  function letterOf(satellite: Point, i: number) {
    const start = Math.atan2(phone.y - satellite.y, phone.x - satellite.x)
    const ring = ROUND.map((degrees) => {
      const way = start + (degrees * Math.PI) / 180
      return { x: satellite.x + ranges[i]! * scale * Math.cos(way), y: satellite.y + ranges[i]! * scale * Math.sin(way) }
    })
    return put(ring, LETTER, 10, i)
  }

  const valuesAt = spans.map(valueOf)
  const balloons = names || {
    phone: put(beside(phone, BY_PHONE), BALLOON, 12),
    crossing: crossing ? put(beside(crossing, BY_CROSSING), BALLOON, 12) : undefined,
  }
  return { satellites, phone, crossing, spans, values: valuesAt, balloons, letters: satellites.map(letterOf) }
}

/** Where a leader from a balloon meets the outline of the dashed phone. */
export function edgeOf(crossing: Point, balloon: Point): Point {
  const [x, y] = [balloon.x - crossing.x, balloon.y - crossing.y]
  const high = Math.abs(x) < 1 ? 13 : 7
  return { x: crossing.x + clamp(x, -7, 7), y: crossing.y + clamp(y, -high, high) }
}
