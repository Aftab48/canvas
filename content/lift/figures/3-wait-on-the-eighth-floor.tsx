'use client'

import { memo, useMemo, useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { duration, measure } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import * as lift from '@/lib/lift'
import { liftFigure3 as words } from '@/strings/en'
import { traceOf, Walls, xOf, yOf, type Axis } from './building'
import { ClockWords, FloorNumbers, Pen, RunButtons, TimeAxis, Trace } from './chart'
import { LiveDot, Name } from './marks'
import { Lamps, Moved, Moving, While } from './moving'
import { HEIGHTS, PEN_TOP, PLACES } from './places'
import { useRun, useTime, type Playing, type Time } from './time'

const RULES = ['nearest', 'collective'] as const
type Rule = (typeof RULES)[number]

/** Zoya's floor, and the first of the people of every run. */
const FLOOR = 8
const ZOYA = 0
/** Seconds from one short trip to the next, at the two ends of the slider, and for how long they go on starting. */
const SELDOM = 30
const OFTEN = 15
const UNTIL = 600

/** Everything the figure asks of a run. */
function dayOf(rule: Rule, every: number) {
  const run = lift.simulate({ top: 8 }, [{ floor: 0 }], rule, [{ at: START.at, from: FLOOR, to: 0 }, ...lift.stream(every, UNTIL)])
  const her = run.people[ZOYA]!
  return {
    run,
    her,
    others: Math.round(lift.waitOfOthers(run, ZOYA)),
    stops: lift.minutesOf(run, her),
    last: lift.lastOut(run),
    lastTrip: Math.max(...run.people.map(({ at }) => at)),
  }
}
type Day = ReturnType<typeof dayOf>

const minutes = (time: number) => (time === 720 ? measure(String(time / 60), 'min') : String(time / 60))
const AXES: Record<Layout['name'], Axis> = {
  narrow: { ...PLACES.narrow.axis, end: 720, ticks: [0, 240, 480, 720], format: minutes },
  wide: { ...PLACES.wide.axis, end: 720, ticks: [0, 120, 240, 360, 480, 600, 720], format: minutes },
}
/** Over the highest floor: how long Zoya waits. */
const WAIT_Y = yOf(PLACES.wide.house, FLOOR) - 16

interface State extends Playing {
  every: number
  rule: Rule
  /** The slider or the rule has been changed. */
  touched: boolean
}

type Action =
  | { type: 'every'; every: number }
  | { type: 'choose'; rule: Rule }
  | { type: 'play'; from: number }
  | { type: 'stand'; at: number }
  | { type: 'reset' }

/** The second in which Zoya presses, one after the first of the short trips. The clock doesn't go back beyond it. */
const START: State = { every: SELDOM, rule: 'nearest', touched: false, at: 1, running: false, runs: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'every':
      return { ...START, rule: state.rule, every: action.every, touched: true, runs: state.runs }
    case 'choose':
      return { ...START, every: state.every, rule: action.rule, touched: true, runs: state.runs }
    case 'play':
      return { ...state, at: action.from, running: true, runs: state.runs + 1 }
    case 'stand':
      return { ...state, at: action.at, running: false }
    case 'reset':
      return START
  }
}

export default function WaitOnTheEighthFloor() {
  const [state, dispatch] = useReducer(reduce, START)
  const { every, rule, touched, at, running } = state
  const day = useMemo(() => dayOf(rule, every), [rule, every])
  const { run, her, others, stops, last, lastTrip } = day
  const key = lift.tellStream(run)

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.stream, (now) => dispatch({ type: 'stand', at: now }))

  const change = (action: Action) => {
    clock.stop()
    dispatch(action)
  }
  const play = () => {
    const from = at < last ? at : START.at
    dispatch({ type: 'play', from })
    clock.play(from, last)
  }

  return (
    <Figure
      ref={figure}
      number={3}
      title={words.title}
      caption={touched ? words.caption[key](every, long(her.wait).replace(' ', '\u00a0')) : words.caption.start}
      captionRoom={[words.caption.start]}
      description={words.description(every, words.taken[rule], long(her.wait, true))}
      say={!running && (at === last || stops.includes(at)) ? words.sayWait[lift.tellWait(her, at)](long(at, true)) : undefined}
      sayKey={state.runs}
      hold={running}
      onReset={() => change({ type: 'reset' })}
      controls={
        <>
          {/* It goes from seldom to often, so that right is busier. */}
          <Slider
            label={words.every}
            value={SELDOM + OFTEN - every}
            min={OFTEN}
            max={SELDOM}
            ticks={3}
            format={(value) => String(SELDOM + OFTEN - value)}
            spoken={(value) => long(SELDOM + OFTEN - value, true)}
            unit="s"
            onChange={(value) => change({ type: 'every', every: SELDOM + OFTEN - value })}
          />
          <RunButtons
            running={running}
            nextName={words.next.moment}
            onPlay={play}
            onPause={clock.pause}
            onNext={() => clock.seek(lift.nextTime(stops, time.now))}
          />
          <Choice
            label={words.rule}
            options={RULES.map((value) => ({ value, text: words.rules[value] }))}
            value={rule}
            onChange={(value) => change({ type: 'choose', rule: value })}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[key]} room={words.verdict.slips} />
          <Readout label={words.readouts.her} value={long(her.wait)} spoken={long(her.wait, true)} room={LONGEST} />
          <Readout
            label={words.readouts.others}
            value={others}
            unit={words.readouts.unit}
            spoken={words.readouts.average(long(others, true))}
            room={words.readouts.average(long(OTHERS))}
          />
        </>
      }
      note={words.note}
    >
      <Stage
        {...HEIGHTS}
        print={rule}
        art={({ name }) => {
          const { house, chart } = PLACES[name]
          const axis = AXES[name]
          const { track, floor } = run.lifts[0]!
          return (
            <>
              <Walls house={house} chart={chart} />
              <path className="line-past" d={`M${xOf(axis, lastTrip)} ${yOf(house, 7)}V${house.ground}`} />
              <Way name={name} day={day} time={time} />
              {/* Zoya's own line on the chart. It stays on the eighth floor, and grows, until the lift's line gets there. */}
              <Moved
                as="path"
                time={time}
                style={vars({ strokeWidth: 'var(--line-ring)' })}
                at={(now) => ({ d: `M${xOf(axis, her.at)} ${yOf(house, FLOOR)}H${xOf(axis, Math.min(now, her.boarded))}` })}
              />
              <Pen house={house} axis={axis} time={time} track={track} floor={floor} top={PEN_TOP} until={last} />
              <Lamps house={house} run={run} time={time} />
              <Moving house={house} run={run} time={time} inked={ZOYA} wheels />
            </>
          )
        }}
        marks={({ name }) => {
          const { house, numbers, clock: corner } = PLACES[name]
          const axis = AXES[name]
          const end = xOf(axis, her.boarded)
          return (
            <>
              <FloorNumbers house={house} x={numbers} />
              <While time={time} from={her.at} until={her.steppedIn}>
                <Name house={house} floor={FLOOR} strong>
                  {words.her}
                </Name>
              </While>
              <Dimension from={{ x: xOf(axis, her.at), y: WAIT_Y }} to={{ x: end, y: WAIT_Y }}>
                {long(her.wait)}
              </Dimension>
              {touched && <LiveDot at={{ x: end, y: yOf(house, FLOOR) }} />}
              <Label at={{ x: xOf(axis, lastTrip), y: yOf(house, 5) }} dx={-6} anchor="end" soft>
                {words.last}
              </Label>
              <ClockWords
                time={time}
                at={corner}
                pace={words.pace(lift.PACE.stream)}
                step={running ? STEP : 1}
                // Rounded down to ten seconds, a run would begin with a step back from where the clock stood.
                format={(now) => long(Math.max(now, Math.floor(at)))}
              />
              <TimeAxis
                axis={axis}
                time={time}
                at={at}
                last={last}
                step={STEP}
                name={words.time}
                spoken={(now) => long(Math.floor(now), true)}
                top={PEN_TOP}
                onSeek={(to) => clock.seek(Math.max(to, START.at))}
                onHold={() => running && clock.pause()}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}

/** Seconds to a key on the clock, and to a change of its words while it runs. */
const STEP = 10

const long = (seconds: number, spoken = false) => duration(seconds * 1000, { spoken })
/** As wide as any wait of Zoya's, and of the others on average. */
const LONGEST = long(643)
const OTHERS = 22

/** The way of the lift for a whole day. A drag of the clock must not draw it again. */
const Way = memo(function Way({ name, day: { run, last }, time }: { name: Layout['name']; day: Day; time: Time }) {
  const { track, floor } = run.lifts[0]!
  const axis = AXES[name]
  return <Trace d={traceOf(PLACES[name].house, axis, track, floor, last, 2)} time={time} axis={axis} ahead />
})
