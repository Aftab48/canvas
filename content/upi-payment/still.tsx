import { pathOf } from '@/kit/geometry'
import { Envelope } from '@/kit/objects/Envelope'
import { Phone } from '@/kit/objects/Phone'
import { Bank, Finger, Switch } from './figures/objects'

/** The size of everything but the phone, which is half the size it has in the figure. */
const SCALE = 0.68

const LINES = [
  [{ x: 24.5, y: 33 }, { x: 30, y: 33 }],
  [{ x: 58, y: 46 }, { x: 96, y: 49 }],
  [{ x: 143, y: 42 }, { x: 124, y: 49 }],
  [{ x: 63, y: 92 }, { x: 96, y: 77 }],
  [{ x: 143, y: 92 }, { x: 124, y: 77 }],
]

/**
 * Figure 1 at step 11, for the contents page: your bank answers the switch. Drawn for this size, without the small bank,
 * the strips and the speaker. The envelope is not yellow, because nobody has just sent it.
 */
export default function Still() {
  return (
    <svg className="mark contents-still" viewBox="0 0 182 120" width={182} height={120} aria-hidden="true">
      <path className="line-context" d={LINES.map(pathOf).join('')} />
      <Finger x={0} y={33} scale={SCALE} />
      <Phone x={44} y={33} width={28} />
      <Bank x={162} y={33} scale={SCALE} />
      <Switch x={110} y={63} scale={SCALE} hand={135} />
      <Bank x={44} y={98} scale={SCALE} />
      <Bank x={162} y={98} scale={SCALE} />
      <Envelope x={80} y={84.3} width={18} />
    </svg>
  )
}
