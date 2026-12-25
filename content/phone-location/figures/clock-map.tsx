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
export function ClockMarks({ layout: { name, px }, clock, dot, step, names }: ClockMarksProps) {
  const isWide = name === 'wide'
  const { sheet, phone, satellites, ways, steps, standing } = PLACES[name]
  const miss = clock.miss * sheet.scale
  const size = Math.abs(miss)
  /** From the middle of the phone towards the edge of circle `i`. */
  const towards = (i: number, by: number): Point => add({ x: 0, y: 0 }, ways[i]!, miss < 0 ? -by : by)
  // While the phone solves, the dot is the thing to watch, and the lines would lie under it.
  const isMeasured = step === null && clock.state !== 'meet'
  const isShort = isMeasured && miss < 0
  /** A place on A's line, clear of the phone, of the arrowhead and of the value. */
  const line = add(phone, towards(0, size * px < SHORTEST ? (COVERED + SHORTEST / 2) / px : (size + 8) / 2))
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
          {inColumn(2, 300, isMeasured && !isShort ? line : undefined)}
          {at && inColumn(3, 360)}
        </>
      )}
      {/* With the circles short of the phone, two of the lines stand between it and the column, so the numbers stand beside
          their parts there as they do on a phone. */}
      {(!isWide || isShort) && (
        <>
          <Callout n={1} at={add(phone, isShort && !isWide ? { x: -32, y: 32 } : { x: -26, y: -26 }, 1 / px)} to={phone} />
          {isMeasured && <Callout n={2} at={add(line, isWide ? { x: 0, y: 32 } : { x: 32, y: 0 }, 1 / px)} to={line} />}
        </>
      )}
      {isMeasured &&
        satellites.map((_, i) => (
          // A long line starts at the edge of the phone. From the middle, the value of the steepest one would fit in its line
          // and the other two would not.
          <Dimension
            key={i}
            from={size * px > 36 ? add(phone, alongRay(towards(i, 1), EDGE, EDGE)) : phone}
            to={add(phone, towards(i, Math.max(size, COVERED / px)))}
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
          <Callout n={3} at={add(at, { x: -30, y: isWide ? -30 : 30 })} to={at} />
        </>
      )}
      {standing}
      {at && <Dot at={at} live />}
    </>
  )
}
