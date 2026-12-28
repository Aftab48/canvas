import { fmt } from '@/kit/format'
import { figureId } from '@/kit/ids'
import { Phone } from '@/kit/objects/Phone'
import { judgeLayout } from '@/lib/gps'
import { PHONE, satelliteAt, START, type Sky } from './figures/drag-state'
import { Camera, DotShape, PHONE_WIDTH, SatelliteShape, SCALE, ScreenMap, TruePlaceShape } from './figures/shapes'
import { CONFIDENCE, NOISE, signalPath } from './figures/shared'

const reading = judgeLayout(START.satellites, PHONE, { sigma: NOISE, confidence: CONFIDENCE, seed: START.seed })
if (reading.verdict === 'no-fix') throw new Error('Figure 1 has no dot to draw at rest')
const { fix, oval } = reading

/** The phone of figure 1 at three quarters of its size, and the satellites on the sides of a box round it. */
const SIZE = 0.75
const SIDES = { x: 73.5, y: 82 }
const SKY: Sky = { x: 91, y: 97, scale: 1, inner: SIDES, outer: SIDES }

/** The two satellites above the phone. The other two are below the cut. */
const satellites = START.satellites.slice(0, 2).map((satellite) => satelliteAt(SKY, satellite))

const moveTo = (x: number, y: number, scale: number) => `translate(${fmt(x)} ${fmt(y)}) scale(${scale})`

/** The upper part of figure 1 at rest, for the contents page. No hub is yellow, because nobody can grab a satellite here. */
export default function Still() {
  return (
    <svg className="mark contents-still" viewBox="0 0 182 120" width={182} height={120} aria-hidden="true">
      {/* The inner one cuts off what runs over its edge. */}
      <svg width={182} height={120}>
        {/* They run on under the phone, which hides the rest of them. */}
        <path className="line-route" d={satellites.map((satellite) => signalPath(SKY, satellite)).join('')} />
        <g transform={moveTo(SKY.x, SKY.y, SIZE)}>
          <Phone width={PHONE_WIDTH}>
            <ScreenMap clip={figureId(1, 'screen', 'phone-location-still')} oval={oval} dot={fix} />
            <Camera />
          </Phone>
        </g>
        <g transform={moveTo(SKY.x, SKY.y, 0.9)}>
          <TruePlaceShape />
        </g>
        <g transform={moveTo(SKY.x + fix.x * SCALE * SIZE, SKY.y + fix.y * SCALE * SIZE, 0.9)}>
          <DotShape />
        </g>
        {satellites.map(({ x, y }, i) => (
          <g key={i} transform={moveTo(x, y, SIZE)}>
            <SatelliteShape />
          </g>
        ))}
      </svg>
    </svg>
  )
}
