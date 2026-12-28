// What only figure 7 draws on the map: the circles that a run has searched, and the first yes with its way to the hospital.
import { fmt } from '@/kit/format'
import { pathOf, type Layout, type Point } from '@/kit/geometry'
import { Arrowhead, Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Over } from '@/kit/Stage'
import { onSheet, People, SHEETS, SIZES, type Sheet } from './map'

/** In `art`: the last circle solid and the earlier ones dashed. After a press of a button the last one settles into its size. */
export function Circles({ sheet, at, radii }: { sheet: Sheet; at: Point; radii: readonly number[] }) {
  const { x, y } = onSheet(sheet, at)
  const { last } = useSettled({ last: radii.at(-1)! })
  return (
    <>
      {radii.slice(0, -1).map((km) => (
        <circle key={km} className="line-past" cx={fmt(x)} cy={fmt(y)} r={fmt(km * sheet.scale)} />
      ))}
      <circle cx={fmt(x)} cy={fmt(y)} r={fmt(last * sheet.scale)} />
    </>
  )
}

/** In CSS pixels, its line included. Its size is the same on every screen, or the tick would have no room on a small one. */
const RADIUS = 8

/** The person whose yes ends the run. In the key it has no place, and a box as large as that of a `PersonMark`. */
export const FirstYes = ({ at }: { at?: Point }) => (
  <Mark at={at} width={14} height={10}>
    <circle className="live" r={RADIUS - 0.75} />
    <path className="on-signal" d="M-3.6 .4L-1.2 3.2L3.6 -3.2" />
  </Mark>
)

/**
 * In front of the pin's stem: whoever was asked and stands behind it, drawn once more, or it would split them in two. Anybody
 * closer to the hospital would hide the dot at the exact place, and anybody that near to `yes`, the first yes, would cover its
 * tick where it lies under the pin. All places are in km.
 */
export function AskedOnStem({ layout, people, at, yes }: { layout: Layout; people: readonly Point[]; at: Point; yes?: Point }) {
  const sheet = SHEETS[layout.name]
  const { disc } = SIZES[layout.name]
  const place = onSheet(sheet, at)
  const tick = yes && onSheet(sheet, yes)
  const between = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
  const onStem = people
    .map((km) => onSheet(sheet, km))
    .filter(
      (one) =>
        Math.abs(one.x - place.x) < disc &&
        one.y < place.y &&
        between(one, place) > disc + 2 &&
        !(tick && between(one, tick) < disc + RADIUS / layout.px),
    )
  return (
    <Over>
      <People {...SIZES[layout.name]} people={onStem.map((at) => ({ at, part: 'asked' }))} />
    </Over>
  )
}

/** Between two places in km: on the drawing, and how many CSS pixels long in the smallest window that shows it. */
function wayBetween({ name, px }: Layout, from: Point, to: Point) {
  const [start, end] = [from, to].map((km) => onSheet(SHEETS[name], km)) as [Point, Point]
  const long = Math.hypot(end.x - start.x, end.y - start.y) * px
  /** So short a way has no room for an arrowhead. */
  const hasHead = long > RADIUS + 14
  // The arrowhead stops clear of the dot at the hospital's exact place.
  const gap = hasHead ? 5 / long : 0
  return { start, tip: { x: end.x + (start.x - end.x) * gap, y: end.y + (start.y - end.y) * gap }, long, hasHead }
}

interface WayInProps {
  layout: Layout
  /** In km. */
  from: Point
  to: Point
}

/** In `art`: the line. It is drawn from the hospital's end, so that a whole dash and not a gap meets the arrowhead. */
export function WayIn({ layout, from, to }: WayInProps) {
  const { start, tip } = wayBetween(layout, from, to)
  return <path className="line-route" d={pathOf([tip, start])} />
}

/** In `marks`: its arrowhead. */
export function WayInHead({ layout, from, to }: WayInProps) {
  const { start, tip, hasHead } = wayBetween(layout, from, to)
  return hasHead && <Arrowhead at={tip} from={start} />
}

/** Whether the first yes stands so near the hospital that it would hide the dot at the exact place. The pin then goes over it. */
export const isUnderPin = (layout: Layout, from: Point, to: Point) => wayBetween(layout, from, to).long < RADIUS + 2
