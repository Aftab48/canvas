'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { fmt, length } from '@/kit/format'
import { pathOf } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Arrowhead, Mark } from '@/kit/Mark'
import { CLOCK, makeDonors, match, RADIUS_BY_URGENCY } from '@/lib/blood'
import { CITY, Extent, onSheet, People, Pin, Region, SIZES, type Sheet } from './figures/map'

const RADIUS_KM = RADIUS_BY_URGENCY.high
const { outcomes, matched, nearestKm } = match(
  { group: 'O-', hospital: CITY, radiusKm: RADIUS_KM, units: 2, urgency: 'high' },
  makeDonors(),
  CLOCK,
)

/** As tall as the card, so the map runs on past its right edge. The whole map would leave the circle half this size. */
const SHEET: Sheet = { x: 290, y: 12.5, scale: 2.9 }
const hospital = onSheet(SHEET, CITY)
const edge = onSheet(SHEET, { x: CITY.x + RADIUS_KM, y: CITY.y })
const nearest = onSheet(SHEET, matched.find((one) => one.distanceKm === nearestKm)!.donor)

const people = outcomes
  .map(({ donor, stage }) => ({
    at: onSheet(SHEET, donor),
    part: stage === 'matched' ? ('found' as const) : stage === 'incompatible' ? ('wrong' as const) : ('out' as const),
  }))
  // A dot on the edge of the card would be cut and look like dirt.
  .filter(({ at }) => at.x < 592)

/** Figure 1 at rest, as far as the middle town: the crowd, the circle round the hospital and the 3 people in it who can be asked. */
export default function Share(words: CardWords) {
  return (
    <ShareCard
      {...words}
      titleWidth={240}
      art={() => (
        <>
          <Region sheet={SHEET} />
          <Extent sheet={SHEET}>
            <circle cx={fmt(hospital.x)} cy={fmt(hospital.y)} r={RADIUS_KM * SHEET.scale} />
          </Extent>
          <path className="line-detail" d={pathOf([hospital, edge]) + pathOf([hospital, nearest])} />
          <People {...SIZES.wide} people={people} />
        </>
      )}
      marks={() => (
        <>
          <Arrowhead at={edge} from={hospital} />
          <Label at={edge} dx={6} anchor="start" bare>
            {length(RADIUS_KM * 1000)}
          </Label>
          <Mark at={hospital} width={26} height={78}>
            <Pin live />
          </Mark>
        </>
      )}
    />
  )
}
