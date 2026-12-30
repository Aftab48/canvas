import { moveTo } from '@/kit/objects/ways'
import { vars } from '@/kit/style'
import * as lift from '@/lib/lift'
import { Body, frosted, leavesOf, traceOf, Walls, yOf, type Axis, type House } from './figures/building'

/** Half of figure 1's building: five floors, the same lift, and somebody who wants the top. */
const HOUSE: House = { top: 4, ground: 112, pitch: 21, left: 4, shafts: [62], car: { width: 24, height: 18 }, person: 14, stand: 10, gap: 8 }
const AXIS: Axis = { from: 88, to: 174, y: 112, end: 49, ticks: [] }
const RUN = lift.simulate({ top: 4 }, [{ floor: 4, riders: [0] }], 'collective', [{ at: 0, from: 2, to: 4 }])
/** Where the car stands in the picture: on its way past the third floor. */
const FLOOR = 3.1

/** Figure 1 in small, for the contents page: a lift on its way down past somebody, and the line it will have drawn. */
export default function Still() {
  const { car, person, shafts } = HOUSE
  const { track, floor } = RUN.lifts[0]!
  const top = yOf(HOUSE, FLOOR) - car.height
  return (
    <svg
      className="mark contents-still"
      viewBox="0 0 182 120"
      width={182}
      height={120}
      // The sheet that it becomes on the essay's page has the same name.
      style={vars({ viewTransitionName: 'still-lift' })}
      aria-hidden="true"
    >
      <Walls house={HOUSE} chart={[84, 178]} />
      <path d={traceOf(HOUSE, AXIS, track, floor, RUN.people[0]!.home)} />
      {/* Longer than it shows, for when the car moves down. */}
      <path className="line-context" d={`M${shafts[0]} 7V${top + 12}`} />
      <g className="still-moves" style={vars({ '--way-x': 0, '--way-y': 1 })}>
        <g transform={moveTo(shafts[0], yOf(HOUSE, FLOOR))}>
          <rect className="solid" stroke="none" x={-car.width / 2} y={-car.height} width={car.width} height={car.height} />
          <g transform={moveTo(-5)}>
            <Body height={person} />
          </g>
          {leavesOf(car).map((leaf) => (
            <rect key={leaf.x} {...frosted} {...leaf} />
          ))}
          <rect x={-car.width / 2} y={-car.height} width={car.width} height={car.height} />
        </g>
      </g>
      <g transform={moveTo(37, yOf(HOUSE, 2))}>
        <Body height={person} inked />
      </g>
    </svg>
  )
}
