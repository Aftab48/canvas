import { vars } from '@/kit/style'
import { Berth, RouteLine, Ticket } from './figures/berth-chart'

const FRAME = { left: 6.5, leg: 40, names: 0, route: 8, foot: 119, tall: 22 }
const [WIDTH, HEIGHT] = [182, 120]
const [FIRST, SECOND, QUEUE] = [29, 64, 104]

/**
 * The left part of figure 1 just after somebody has cancelled, drawn for this size, for the contents page: one gap that is
 * too short, one ticket given up, and yours straight under it, with no berth. Nothing is yellow, because nobody has moved.
 */
export default function Still() {
  return (
    <svg className="mark contents-still" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} aria-hidden="true">
      {/* The inner one cuts off what runs over the right edge. */}
      <svg width={WIDTH} height={HEIGHT}>
        <RouteLine frame={FRAME} />
        <Berth frame={FRAME} y={FIRST} />
        <Berth frame={FRAME} y={SECOND} />
        <Ticket frame={FRAME} trip={{ from: 0, to: 2 }} y={FIRST} />
        <Ticket frame={FRAME} trip={{ from: 3, to: 5 }} y={FIRST} />
        <Ticket frame={FRAME} trip={{ from: 0, to: 2 }} y={SECOND} way="past" />
        <Ticket frame={FRAME} trip={{ from: 2, to: 5 }} y={SECOND} />
        <g className="still-moves" style={vars({ '--way-x': 0, '--way-y': -1 })}>
          <Ticket frame={FRAME} trip={{ from: 0, to: 2 }} y={QUEUE} you />
        </g>
      </svg>
    </svg>
  )
}
