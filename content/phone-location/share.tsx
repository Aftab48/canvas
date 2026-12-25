'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { fmt } from '@/kit/format'
import { Arrowhead, Mark } from '@/kit/Mark'
import { alongRay, judgeLayout, type Point } from '@/lib/gps'
import { PHONE, satelliteAt, START, type Sky } from './figures/drag-state'
import { MapScreen } from './figures/phone-map'
import { Dot, PHONE_WIDTH, SatelliteShape, SCALE, TruePlace } from './figures/shapes'
import { CONFIDENCE, LETTERS, NOISE, signalPath } from './figures/shared'

const reading = judgeLayout(START.satellites, PHONE, { sigma: NOISE, confidence: CONFIDENCE, seed: START.seed })
if (reading.verdict === 'no-fix') throw new Error('Figure 1 has no dot to draw at rest')
const { fix } = reading

/** The phone of figure 1 at three quarters of its size, which leaves room above and below it for the satellites. */
const SIZE = 0.75
const EDGE = { x: (PHONE_WIDTH / 2) * SIZE, y: PHONE_WIDTH * SIZE }
const SKY: Sky = { x: 446, y: 157.5, scale: 0.19, inner: EDGE, outer: { x: 118, y: 132 } }

const onPhone = ({ x, y }: Point): Point => ({ x: SKY.x + x, y: SKY.y + y })
const signals = START.satellites.map((satellite) => ({ from: satelliteAt(SKY, satellite), to: onPhone(alongRay(satellite, EDGE, EDGE)) }))

/** Figure 1 at rest, without the numbers, which would point at names that a card has no room for. */
export default function Share(words: CardWords) {
  return (
    <ShareCard
      {...words}
      art={(layout) => (
        <>
          <path className="line-route" d={signals.map(({ from, to }) => signalPath(from, to)).join('')} />
          <g transform={`translate(${fmt(SKY.x)} ${fmt(SKY.y)}) scale(${SIZE})`}>
            <MapScreen layout={layout} at={PHONE} reading={reading} dot={fix} />
          </g>
        </>
      )}
      marks={() => (
        <>
          <TruePlace at={SKY} />
          <Dot at={onPhone({ x: fix.x * SCALE * SIZE, y: fix.y * SCALE * SIZE })} />
          {signals.map(({ from, to }, i) => (
            <Arrowhead key={i} at={to} from={from} />
          ))}
          {signals.map(({ from }, i) => (
            <Mark key={i} width={48} height={22} at={from}>
              <SatelliteShape letter={LETTERS[i]} live />
            </Mark>
          ))}
        </>
      )}
    />
  )
}
