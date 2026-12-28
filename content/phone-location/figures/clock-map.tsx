import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { fmt, length } from '@/kit/format'
import { pathOf, type Layout } from '@/kit/geometry'
import { Mark } from '@/kit/Mark'
import { Over } from '@/kit/Stage'
import { alongRay, distance, type ClockReading, type Point } from '@/lib/gps'
import { PUZZLE, SHEETS, STEPS } from './clock-state'
import { RangeTag } from './marks'
import { Dot, MapPhone, Satellite } from './shapes'
import { LETTERS, NAMES, toStage, type Sheet } from './shared'

// The drawing of figure 5: three satellites that stand still, and the circles that a clock correction gives them.

function placesOn(sheet: Sheet) {
  const phone = toStage(sheet, PUZZLE.phone)
  const satellites = PUZZLE.satellites.map((satellite) => toStage(sheet, satellite))
  return {
    sheet,
    phone,
    satellites,
    /** From each satellite past the phone, one unit long. */
    ways: satellites.map((satellite) => {
      const away = distance(satellite, phone)
      return { x: (phone.x - satellite.x) / away, y: (phone.y - satellite.y) / away }
    }),
    steps: STEPS.map((step) => toStage(sheet, step)),
    /** What never moves, drawn once. */
    standing: (
      <>
        {satellites.map((satellite, i) => (
          <Satellite key={i} at={satellite} letter={LETTERS[i]!} />
        ))}
        <MapPhone at={phone} />
      </>
    ),
  }
}
const PLACES = { narrow: placesOn(SHEETS.narrow), wide: placesOn(SHEETS.wide) }

const add = (a: Point, b: Point, by = 1): Point => ({ x: a.x + b.x * by, y: a.y + b.y * by })

/** In `art`: how far each satellite is, as the phone has measured it, less the correction. */
export function Circles({ layout, clock }: { layout: Layout; clock: ClockReading }) {
  const { sheet, satellites } = PLACES[layout.name]
  return satellites.map(({ x, y }, i) => <circle key={i} cx={fmt(x)} cy={fmt(y)} r={fmt(clock.radii[i]! * sheet.scale)} />)
}

/** Half the phone on a map, at one pixel to the unit. */
const EDGE: Point = { x: 6, y: 12 }
/** Pixels from the middle of the phone that it covers at most, whichever way a line leaves it. */
const COVERED = 13
/** A reach line shorter than this, in pixels, is turned round by the kit: it points at its end from outside. */
const SHORTEST = 16

/** Where the balloons of the phone and of the miss may stand beside their parts, in pixels, the best place first. */
const BESIDE = {
  big: { phone: [{ x: -26, y: -26 }, { x: 40, y: 40 }], miss: [{ x: 32, y: 0 }, { x: -26, y: -26 }, { x: -23, y: -23 }] },
  small: {
    narrow: { phone: [{ x: -40, y: -40 }, { x: -23, y: -23 }], miss: [{ x: 40, y: 40 }, { x: 32, y: 0 }] },
    wide: { phone: [{ x: 0, y: 57 }, { x: -23, y: 23 }], miss: [{ x: -40, y: 40 }] },
  },
}

/** From the middle of the phone towards the edge of a circle, back towards its satellite when the circle is too small. */
const towards = (way: Point, miss: number, by: number): Point => add({ x: 0, y: 0 }, way, miss < 0 ? -by : by)

/**
 * The balloons of the phone and of the miss, and the place on A's line that the second one points at. As the circles
 * shrink they sweep over every place near the phone, so each balloon takes the first of its places that they leave free.
 */
export function balloonsOn({ name, px }: Pick<Layout, 'name' | 'px'>, clock: ClockReading, isShort: boolean) {
  const { sheet, phone, satellites, ways } = PLACES[name]
  const size = Math.abs(clock.miss) * sheet.scale
  // Clear of the phone, of the arrowhead and of the value.
  const line = add(phone, towards(ways[0]!, clock.miss, size * px < SHORTEST ? (COVERED + SHORTEST / 2) / px : (size + 8) / 2))
  const isFree = (balloon: Point) =>
    satellites.every((satellite, i) => Math.abs(distance(satellite, balloon) - clock.radii[i]! * sheet.scale) * px > 11)
  const beside = (part: Point, places: readonly Point[]) => {
    const all = places.map((place) => add(part, place, 1 / px))
    return all.find(isFree) ?? all[0]!
  }
  const places = isShort ? BESIDE.small[name] : BESIDE.big
  return { phone: beside(phone, places.phone), miss: beside(line, places.miss), line }
}

interface ClockMarksProps {
  layout: Layout
  clock: ClockReading
  /** Where the phone guesses it is, in metres, or null while it doesn't. */
  dot: Point | null
  /** Where the solver has got to, or null while the reader has the slider. */
  step: number | null
  names: readonly string[]
}

/** In `marks`: the satellites and the phone, how far the circles miss it, and the dot with the way it came. */
export function ClockMarks({ layout, clock, dot, step, names }: ClockMarksProps) {
  const { name, px } = layout
  const isWide = name === 'wide'
  const { sheet, phone, satellites, ways, steps, standing } = PLACES[name]
  const size = Math.abs(clock.miss) * sheet.scale
  // With a dot on the drawing that is the thing to watch, and the lines would lie under it.
  const isMeasured = !dot && clock.state !== 'meet'
  const isShort = isMeasured && clock.miss < 0
  const balloons = balloonsOn(layout, clock, isShort)
  const at = dot && toStage(sheet, dot)
  const before = steps.slice(0, step ?? 0)
  const inColumn = (n: number, y: number, to?: Point) => <Callout n={n} at={{ x: NAMES.x, y }} to={to} name={names[n - 1]} wrap={NAMES.wrap} />
  return (
    <>
      {satellites.map((satellite, i) => (
        <RangeTag key={i} letter={LETTERS[i]!} satellite={satellite} phone={phone} radius={clock.radii[i]! * sheet.scale} />
      ))}
      {isWide && (
        <>
          {inColumn(1, 120, isShort ? undefined : phone)}
          {/* The dot and the miss are never there together, so their names take turns. */}
          {at ? inColumn(3, 300) : inColumn(2, 300, isMeasured && !isShort ? balloons.line : undefined)}
        </>
      )}
      {/* With the circles short of the phone, two of the lines stand between it and the column, so the numbers stand beside
          their parts there as they do on a phone. */}
      {(!isWide || isShort) && (
        <>
          <Callout n={1} at={balloons.phone} to={phone} />
          {isMeasured && <Callout n={2} at={balloons.miss} to={balloons.line} />}
        </>
      )}
      {isMeasured &&
        ways.map((way, i) => (
          // A long line starts at the edge of the phone. From the middle, the value of the steepest one would fit in its line
          // and the other two would not.
          <Dimension
            key={i}
            from={size * px > 36 ? add(phone, alongRay(towards(way, clock.miss, 1), EDGE, EDGE)) : phone}
            to={add(phone, towards(way, clock.miss, Math.max(size, COVERED / px)))}
            reach
          >
            {length(Math.abs(clock.miss))}
          </Dimension>
        ))}
      {at && (
        <>
          {before.length > 0 && (
            <Over>
              <path className="line-route" d={pathOf([...before, at])} />
            </Over>
          )}
          {before.map((place, i) => (
            <Mark key={i} at={place} width={12} height={12}>
              <circle className="solid line-past" r={5.25} />
            </Mark>
          ))}
          <Callout n={3} at={add(at, { x: 34, y: isWide ? 34 : -34 }, 1 / px)} to={at} />
        </>
      )}
      {standing}
      {at && <Dot at={at} live />}
    </>
  )
}
