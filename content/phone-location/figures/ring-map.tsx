import { Callout } from '@/kit/Callout'
import { fmt, length } from '@/kit/format'
import { dotsPath, pathOf, type Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Arrowhead } from '@/kit/Mark'
import { Over } from '@/kit/Stage'
import { vars } from '@/kit/style'
import type { RingArc, RingReading } from '@/lib/gps'
import { aroundAt, RINGS, type Ring } from './bunch-state'
import { placesOn } from './ring-places'
import { Oval, TruePlace } from './shapes'
import { NAMES } from './shared'

// The ring of figure 6 and the ground inside it: the part of the ring that the satellites cover, the oval, the readings.

/** The whole ring, with a tick every 10 degrees. It never changes, so React passes over it. */
const drawRing = (ring: Ring) => (
  <>
    <circle className="line-context" cx={ring.x} cy={ring.y} r={ring.radius} />
    <path
      className="line-context"
      d={Array.from({ length: 36 }, (_, i) => pathOf([ring.radius - 6, ring.radius].map((units) => aroundAt(ring, i * 10, units)))).join('')}
    />
  </>
)
const RING = { narrow: drawRing(RINGS.narrow), wide: drawRing(RINGS.wide) }

interface MapProps {
  layout: Layout
  reading: RingReading
  covered: RingArc
}

/** In `art`: the ring, the arc over the directions covered, and the oval with the line that says how far it reaches. */
export function RingArt({ layout, reading, covered }: MapProps) {
  const ring = RINGS[layout.name]
  const { from, to } = covered
  const [start, end] = [aroundAt(ring, from, ring.arc), aroundAt(ring, to, ring.arc)]
  // From just inside the arc out to the hub of a satellite, 2 px short of it.
  const extension = (angle: number) => pathOf([ring.arc - 4 / layout.px, ring.radius - 13 / layout.px].map((units) => aroundAt(ring, angle, units)))
  const { turn, reach } = placesOn(layout, reading, covered)
  return (
    <>
      {RING[layout.name]}
      <path
        className="line-detail"
        d={`${pathOf([start])}A${ring.arc} ${ring.arc} 0 ${to - from > 180 ? 1 : 0} 1 ${fmt(end.x)} ${fmt(end.y)}${extension(from)}${extension(to)}${pathOf([reach.from, reach.to])}`}
      />
      <Oval at={ring} oval={reading.oval} scale={ring.scale} turn={turn} />
    </>
  )
}

/** Under the satellites in `marks`: the degrees covered, how far the oval reaches, the readings, and the numbers and names of the parts. */
export function RingMarks({ layout, reading, covered, value, names }: MapProps & { value: string; names: readonly string[] }) {
  const ring = RINGS[layout.name]
  const { reach, reachValue, degrees, specks, balloons, edge } = placesOn(layout, reading, covered)
  return (
    <>
      {[covered.from, covered.to].map((angle, i) => (
        <Arrowhead key={i} at={aroundAt(ring, angle, ring.arc)} from={aroundAt(ring, angle + (i ? -4 : 4), ring.arc)} />
      ))}
      <Label at={degrees}>{value}</Label>
      <Arrowhead at={reach.to} from={reach.from} />
      <Label at={reachValue}>{length(reading.oval.radius)}</Label>
      <Callout n={1} at={balloons[0]} to={ring} />
      <Callout n={2} at={balloons[1]} to={edge} />
      {/* No leaders from the names: they would run across the ring, and under a satellite or a value wherever one went. */}
      {layout.name === 'wide' &&
        names.map((name, i) => <Callout key={name} n={i + 1} at={{ x: NAMES.x, y: ring.y - 32 + i * 64 }} name={name} wrap={NAMES.wrap} />)}
      <TruePlace at={ring} />
      <Over>
        <path className="dots" style={vars({ '--dot': 'var(--dot-2)' })} d={dotsPath(specks)} />
      </Over>
    </>
  )
}
