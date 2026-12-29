'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { measure } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import * as lift from '@/lib/lift'
import { liftFigure1 as words } from '@/strings/en'
import { doorOf, traceOf, Walls, xOf, yOf, type Axis, type House } from './figures/building'
import { Moving } from './figures/moving'
import { makeTime } from './figures/time'

/** The building and the chart of figure 1, beside a title of three lines. */
const HOUSE: House = { top: 8, ground: 262, pitch: 22, left: 300, shafts: [364], car: { width: 28, height: 20 }, person: 16, stand: 12, gap: 9 }
const CHART = [394, 584] as const
const AXIS: Axis = { from: 398, to: 578, y: 280, end: 60, ticks: [] }

const [PASSING, STOPPING] = (['collective', 'nearest'] as const).map((rule) =>
  lift.simulate({ top: 8 }, [{ floor: 8, riders: [0] }], rule, [{ at: 0, from: 3, to: 7 }]),
) as [lift.Run, lift.Run]
const YOU = PASSING.people[0]!
const OVER = makeTime(lift.lastOut(PASSING))

const lineOf = ({ lifts, people }: lift.Run) => traceOf(HOUSE, AXIS, lifts[0]!.track, lifts[0]!.floor, people[0]!.home)
const seconds = (time: number) => measure(String(time), 's')

/** Figure 1 once both ways up have been seen: the line that goes past you, the one that stops, and the point where they meet. */
export default function Share(card: CardWords) {
  const [pass] = lift.moments(PASSING)
  return (
    <ShareCard
      {...card}
      art={() => (
        <>
          <Walls house={HOUSE} chart={CHART} />
          <path className="line-past" d={lineOf(STOPPING)} />
          <path d={lineOf(PASSING)} />
          <Moving house={HOUSE} run={PASSING} time={OVER} inked={YOU.id} stay />
        </>
      )}
      marks={() => (
        <>
          <Label at={{ x: doorOf(HOUSE) - HOUSE.stand, y: yOf(HOUSE, YOU.to) }} dx={-7} dy={-9} anchor="end" bare strong>
            {words.you}
          </Label>
          <Label at={{ x: xOf(AXIS, pass!.at), y: yOf(HOUSE, YOU.from) }} dx={9} dy={-10} anchor="start">
            {words.first.pass(seconds(pass!.at))}
          </Label>
          <Label at={{ x: xOf(AXIS, YOU.home), y: yOf(HOUSE, YOU.to) }} dx={6} dy={-16} anchor="end">
            {words.out(seconds(YOU.home))}
          </Label>
          <Mark at={{ x: xOf(AXIS, YOU.home), y: yOf(HOUSE, YOU.to) }} width={12} height={12}>
            <circle className="live" stroke="none" r={4.5} />
            <circle r={4.5} />
          </Mark>
        </>
      )}
    />
  )
}
