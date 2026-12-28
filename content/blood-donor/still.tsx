import { fmt } from '@/kit/format'
import { dotsPath } from '@/kit/geometry'
import { vars } from '@/kit/style'
import { CLOCK, makeDonors, match, RADIUS_BY_URGENCY } from '@/lib/blood'
import { CITY, onSheet, Pin, Region, type Sheet } from './figures/map'

const RADIUS_KM = RADIUS_BY_URGENCY.high
const { outcomes } = match({ group: 'O-', hospital: CITY, radiusKm: RADIUS_KM, units: 2, urgency: 'high' }, makeDonors(), CLOCK)

/** The whole circle just fits: it touches the left edge, where the text of the row starts, and is centred from top to bottom. */
const SHEET: Sheet = { x: -10.8, y: -32.4, scale: 1.65 }

/** The left-hand part of figure 1 at rest, for the contents page: a crowd, one circle, three people picked out. No yellow. */
export default function Still() {
  const [found, others] = [true, false].map((is) =>
    outcomes.filter(({ stage }) => (stage === 'matched') === is).map(({ donor }) => onSheet(SHEET, donor)),
  )
  const hospital = onSheet(SHEET, CITY)
  return (
    <svg className="mark contents-still" viewBox="0 0 182 120" width={182} height={120} aria-hidden="true">
      {/* The inner one cuts off what runs over its edge. */}
      <svg width={182} height={120}>
        <Region sheet={SHEET} />
        <circle cx={fmt(hospital.x)} cy={fmt(hospital.y)} r={RADIUS_KM * SHEET.scale} />
        {/* As small as a line is wide, or the city would be one blot. A dot on the edge would be cut and look like dirt. */}
        <path
          className="dots line-context"
          style={vars({ '--dot': 'var(--line-object)' })}
          d={dotsPath(others!.filter(({ x, y }) => x < 180 && y > 2 && y < 118))}
        />
        {found!.map(({ x, y }, i) => (
          <circle key={i} className="solid" cx={fmt(x)} cy={fmt(y)} r={3.5} />
        ))}
        <g transform={`translate(${fmt(hospital.x)} ${fmt(hospital.y)}) scale(.67)`}>
          <Pin />
        </g>
      </svg>
    </svg>
  )
}
