'use client'

import { useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { measure } from '@/kit/format'
import { dotsPath, type Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as lift from '@/lib/lift'
import { liftFigure2 as words } from '@/strings/en'
import { traceOf, Walls, xOf, yOf, type Axis } from './building'
import { ClockWords, FloorNumbers, Pen, RunButtons, TimeAxis, Trace } from './chart'
import { LiveDot, Name } from './marks'
import { Lamps, Moving, While } from './moving'
import { HEIGHTS, PEN_TOP, PLACES } from './places'
import { sayMoment } from './say'
import { useRun, useTime, type Playing } from './time'

const RULES = ['first', 'nearest', 'collective'] as const
type Rule = (typeof RULES)[number]

/** Where the lift stands, and Asha, Bilal and Chitra in the order in which they press. */
const FLOOR = 4
const CALLERS = [{ at: 0, from: 6, to: 0 }, { at: 1, from: 2, to: 0 }, { at: 2, from: 8, to: 0 }]

/** Everything the figure asks of a run. It asks once, when it loads. */
function runBy(rule: Rule) {
  const run = lift.simulate({ top: 8 }, [{ floor: FLOOR }], rule, CALLERS)
  // One lift takes all three to the ground, so they are down in the same second.
  return { run, moments: lift.moments(run), last: lift.lastOut(run), home: run.people[0]!.home }
}
const RUNS = { first: runBy('first'), nearest: runBy('nearest'), collective: runBy('collective') }

const LONGEST = Math.max(...RULES.map((rule) => RUNS[rule].run.longestWait))

const TIMES = { end: 84, ticks: [0, 20, 40, 60, 80] }
const AXES: Record<Layout['name'], Axis> = { narrow: { ...PLACES.narrow.axis, ...TIMES }, wide: { ...PLACES.wide.axis, ...TIMES } }

const lineOf = (name: Layout['name'], { run, home }: (typeof RUNS)[Rule]) => traceOf(PLACES[name].house, AXES[name], run.lifts[0]!.track, FLOOR, home)
const linesOf = (name: Layout['name']) => ({
  first: lineOf(name, RUNS.first),
  nearest: lineOf(name, RUNS.nearest),
  collective: lineOf(name, RUNS.collective),
})
const LINES = { narrow: linesOf('narrow'), wide: linesOf('wide') }

/** Whose words stand under their step and not over it, because the lift goes up from there and would run through them. */
const UNDER: Record<Rule, number | null> = { first: 1, nearest: 0, collective: null }

interface State extends Playing {
  rule: Rule
  /** The rule before this one, whose line stays on the chart. Null at rest. */
  before: Rule | null
}

type Action = { type: 'choose'; rule: Rule } | { type: 'play'; from: number } | { type: 'stand'; at: number } | { type: 'reset' }

/** All three have pressed, and the lift has just set off, the same way under every rule. */
const START: State = { rule: 'first', before: null, at: 3, running: false, runs: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'choose':
      return { ...START, rule: action.rule, before: state.rule, runs: state.runs }
    case 'play':
      return { ...state, at: action.from, running: true, runs: state.runs + 1 }
    case 'stand':
      return { ...state, at: action.at, running: false }
    case 'reset':
      return START
  }
}

export default function ThreeRulesThreeCallers() {
  const [state, dispatch] = useReducer(reduce, START)
  const { rule, before, at, running } = state
  const { run, moments, last, home } = RUNS[rule]

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.callers, (now) => dispatch({ type: 'stand', at: now }))
  const moment = running ? undefined : moments.find((one) => one.at === at)

  const choose = (value: Rule) => {
    clock.stop()
    dispatch({ type: 'choose', rule: value })
  }
  const play = () => {
    const from = at < last ? at : START.at
    dispatch({ type: 'play', from })
    clock.play(from, last)
  }

  return (
    <Figure
      ref={figure}
      number={2}
      title={words.title}
      caption={words.caption[rule]}
      captionRoom={[words.caption.first, words.caption.collective]}
      description={words.description[rule]}
      say={moment ? sayMoment(words.say, moment, words.names) : !running && at === last ? words.done(seconds(last, true)) : undefined}
      sayKey={state.runs}
      hold={running}
      onReset={() => {
        clock.stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        <>
          <RunButtons
            running={running}
            nextName={words.next.moment}
            onPlay={play}
            onPause={clock.pause}
            onNext={() => clock.seek(lift.nextTime(moments.map((one) => one.at), time.now))}
          />
          <Choice label={words.rule} options={RULES.map((value) => ({ value, text: words.rules[value] }))} value={rule} onChange={choose} />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict(home)} />
          {run.people.map(({ id, wait }) => (
            <Readout key={id} label={words.waits(words.names[id]!)} value={seconds(wait)} spoken={seconds(wait, true)} room={seconds(LONGEST)} />
          ))}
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
              {before && <path className="line-past" d={LINES[name][before]} />}
              <Trace d={LINES[name][rule]} time={time} axis={axis} ahead />
              <path className="leader-dot" d={dotsPath(moments.map((one) => ({ x: xOf(axis, one.at), y: yOf(house, one.floor) })))} />
              <Pen house={house} axis={axis} time={time} track={track} floor={floor} top={PEN_TOP} until={home} />
              <Lamps house={house} run={run} time={time} />
              <Moving house={house} run={run} time={time} stay wheels />
            </>
          )
        }}
        marks={({ name, width }) => {
          const { house, numbers, clock: corner } = PLACES[name]
          const axis = AXES[name]
          const end = { x: xOf(axis, home), y: yOf(house, 0) }
          const pass = moments.find(({ kind }) => kind === 'pass')
          const isNarrow = name === 'narrow'
          return (
            <>
              <FloorNumbers house={house} x={numbers} />
              {run.people.map(({ id, at: pressed, steppedIn, from }) => (
                <While key={id} time={time} from={pressed} until={steppedIn}>
                  <Name house={house} floor={from}>
                    {words.names[id]!}
                  </Name>
                </While>
              ))}
              {run.people.map(({ id, boarded, from, wait }) => (
                <Label
                  key={id}
                  at={{ x: xOf(axis, boarded), y: yOf(house, from) }}
                  // No line goes over the highest floor. On a phone the words stand in the middle there, or larger type would leave the drawing.
                  {...(isNarrow && from === house.top
                    ? { dy: -10 }
                    : { ...(UNDER[rule] === id ? { dx: 0, dy: 12 } : { dx: 9, dy: -10 }), anchor: 'start' as const })}
                >
                  {words.step(words.names[id]!, seconds(wait))}
                </Label>
              ))}
              {pass && (
                <Label at={{ x: xOf(axis, pass.at), y: yOf(house, pass.floor) }} dx={9} dy={isNarrow ? 20 : 12} anchor="start" wrap={isNarrow ? 60 : undefined}>
                  {isNarrow ? words.passShort : words.pass}
                </Label>
              )}
              {/* The last seconds of the axis are close to the edge of a phone, and there the words end at the edge. */}
              <Label {...(isNarrow && home > 70 ? { at: { x: width, y: end.y }, dx: -6, anchor: 'end' } : { at: end, dx: 8, anchor: 'start' })} dy={-12}>
                {seconds(home)}
              </Label>
              {before && <LiveDot at={end} />}
              <ClockWords time={time} at={corner} pace={words.pace(lift.PACE.callers)} />
              <TimeAxis
                axis={axis}
                time={time}
                at={at}
                last={last}
                name={words.time}
                top={PEN_TOP}
                onSeek={clock.seek}
                onHold={() => running && clock.pause()}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}

const seconds = (time: number, spoken = false) => measure(String(time), 's', spoken)
