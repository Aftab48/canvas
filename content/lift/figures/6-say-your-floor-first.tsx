'use client'

import { useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt, measure } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as lift from '@/lib/lift'
import { liftFigure6 as words } from '@/strings/en'
import { roofOf, Walls, type Axis, type House } from './building'
import { ClockWords, FloorNumbers, RunButtons, TimeAxis } from './chart'
import { Moving, Pressed } from './moving'
import { useRun, useTime, type Playing } from './time'

const RULES = ['collective', 'grouped'] as const
type Rule = (typeof RULES)[number]
const TIMES = ['morning', 'lunch'] as const
type When = (typeof TIMES)[number]

/** Both runs of one queue of 24, and what the figure prints of them. It asks once, when it loads. */
function dayOf(when: When) {
  const people = lift.crowd({ top: 10, when, perMinute: 24, minutes: 1, seed: 122 })
  const runOf = (rule: Rule) => {
    const run = lift.simulate({ top: 10 }, [{ floor: 0 }, { floor: 0 }, { floor: 0 }], rule, people)
    // The two parts of a bar have to add up to its end, so the ride is what is left when both are rounded.
    return { run, wait: Math.round(run.averageWait), trip: Math.round(run.averageJourney), stops: lift.stepsTo(run.end, 10) }
  }
  const [collective, grouped] = [runOf('collective'), runOf('grouped')]
  return { collective, grouped, both: lift.compare(collective.run, grouped.run).both }
}
const DAYS = { morning: dayOf('morning'), lunch: dayOf('lunch') }

/** Where the bars start, where 90 seconds would end, how thick they are, and how far it is from one to the next. */
interface Bars extends Point {
  to: number
  height: number
  gap: number
}

interface Places {
  house: House
  axis: Axis
  /** The middle of the floor numbers, and where the time stands. */
  numbers: number
  clock: Point
  bars: Bars
  /** The left edge of what the bars are called. */
  names: number
}

const PLACES: Record<Layout['name'], Places> = {
  narrow: {
    house: { top: 10, ground: 310, pitch: 25, left: 24, shafts: [196, 252, 308], car: { width: 48, height: 22 }, person: 16, stand: 8, gap: 8.6 },
    axis: { from: 30, to: 336, y: 338, end: 190, ticks: [0, 60, 120, 180] },
    numbers: 10,
    clock: { x: 24, y: 17 },
    bars: { x: 106, to: 330, y: 392, height: 14, gap: 27 },
    names: 16,
  },
  wide: {
    house: { top: 10, ground: 376, pitch: 31, left: 48, shafts: [300, 372, 444], car: { width: 62, height: 27 }, person: 21, stand: 8, gap: 12.4 },
    axis: { from: 54, to: 472, y: 406, end: 190, ticks: [0, 30, 60, 90, 120, 150, 180] },
    numbers: 28,
    clock: { x: 48, y: 14 },
    bars: { x: 540, to: 836, y: 146, height: 20, gap: 96 },
    names: 540,
  },
}

interface State extends Playing {
  rule: Rule
  when: When
  /** False at rest, when the caption counts the people who wait at the second where the clock stands. */
  touched: boolean
  /** The reader has just put the clock somewhere, or it has come to its end. Then the figure says who is where. */
  stood: boolean
}

type Action =
  | { type: 'choose'; change: Partial<Pick<State, 'rule' | 'when'>> }
  | { type: 'play'; from: number }
  | { type: 'stand'; at: number }
  | { type: 'reset' }

const START: State = { rule: 'collective', when: 'morning', at: 60, running: false, runs: 0, touched: false, stood: false }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'choose': {
      // The clock stays where it is, so that one moment can be compared, as far as the other run lasts that long.
      const next = { ...state, ...action.change, touched: true, stood: false }
      return { ...next, at: Math.min(state.at, DAYS[next.when][next.rule].run.end) }
    }
    case 'play':
      return { ...state, at: action.from, running: true, runs: state.runs + 1, touched: true }
    case 'stand':
      return { ...state, at: action.at, running: false, touched: true, stood: true }
    case 'reset':
      return START
  }
}

const seconds = (time: number, spoken = false) => measure(String(time), 's', spoken)

export default function SayYourFloorFirst() {
  const [state, dispatch] = useReducer(reduce, START)
  const { rule, when, at, running, touched, stood } = state
  const day = DAYS[when]
  const { run, wait, trip, stops } = day[rule]
  const key = lift.tellQueue(when, rule)

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.queue, (now) => dispatch({ type: 'stand', at: now }))

  const choose = (change: Partial<Pick<State, 'rule' | 'when'>>) => {
    if (running) clock.pause()
    dispatch({ type: 'choose', change })
  }
  const play = () => {
    const from = at < run.end ? at : 0
    dispatch({ type: 'play', from })
    clock.play(from, run.end)
  }

  const isStop = stood && !running && stops.includes(at)
  const { waiting, inside } = lift.peopleAt(run, at)
  const opened = words.readouts.times(run.stops)
  const { of } = words.readouts
  const { is: describe, when: whens, rule: rules } = words.description

  return (
    <Figure
      ref={figure}
      number={6}
      title={words.title}
      caption={words.caption[touched ? key : 'start']}
      captionRoom={[words.caption['morning-floors'], words.caption['lunch-floors']]}
      description={describe(whens[when], rules[rule], opened, seconds(wait, true), seconds(trip, true))}
      say={isStop ? words.say(seconds(at, true), String(waiting), String(inside)) : undefined}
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
            nextName={words.next.tenSeconds}
            onPlay={play}
            onPause={clock.pause}
            onNext={() => clock.seek(lift.nextTime(stops, time.now))}
          />
          <Choice
            label={words.landing}
            options={RULES.map((value) => ({ value, text: words.rules[value] }))}
            value={rule}
            onChange={(value) => choose({ rule: value })}
          />
          <Choice
            label={words.when}
            options={TIMES.map((value) => ({ value, text: words.times[value] }))}
            value={when}
            onChange={(value) => choose({ when: value })}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[key]} room={words.verdict['morning-floors']} />
          <Readout label={words.readouts.doors} value={opened} />
          <Readout label={words.readouts.both} value={of[rule](day.both, run.people.length)} room={of.collective(day.both, run.people.length)} />
        </>
      }
      keyItems={[{ mark: wanted, text: words.key }]}
      note={words.note}
    >
      <Stage
        wide={{ height: 456 }}
        narrow={{ height: 448 }}
        print={key}
        art={({ name }) => {
          const { house, bars } = PLACES[name]
          return (
            <>
              <Walls house={house} across />
              <Pressed house={house} run={run} time={time} />
              <Moving house={house} run={run} time={time} come />
              {RULES.map((value, i) => {
                const { x, y, end, cut } = barOf(bars, i, day[value])
                return <path key={value} className={value === rule ? undefined : 'line-context'} d={`M${x} ${y}H${end}v${bars.height}H${x}ZM${cut} ${y}v${bars.height}`} />
              })}
            </>
          )
        }}
        marks={({ name }) => {
          const { house, axis, numbers, clock: corner, bars, names } = PLACES[name]
          const isWide = name === 'wide'
          return (
            <>
              <FloorNumbers house={house} x={numbers} every={2} />
              <ClockWords time={time} at={corner} beside={46} pace={words.pace(lift.PACE.queue)} />
              {/* Over the bars, or where there is no room for that over their numbers. */}
              {isWide ? (
                <Label at={bars} dy={-38} anchor="start" strong>
                  {words.trip}
                </Label>
              ) : (
                <Label at={{ x: axis.to, y: bars.y }} dx={12} dy={-9} anchor="end" soft>
                  {words.tripShort}
                </Label>
              )}
              {RULES.map((value, i) => {
                const { x, y, end, cut } = barOf(bars, i, day[value])
                const { wait: first, trip: whole } = day[value]
                const middle = y + bars.height / 2
                /** The two parts are named under each bar with their seconds, or once over the first bar where there is no room for more. */
                const parts = isWide ? { y: y + bars.height, dy: 12 } : { y, dy: -9 }
                return (
                  <span key={value}>
                    <Label at={{ x: names, y: isWide ? y : middle }} dy={isWide ? -12 : 0} anchor="start" soft={value !== rule}>
                      {words.bars[value]}
                    </Label>
                    <Label at={{ x: end, y: middle }} dx={6} anchor="start" strong>
                      {seconds(whole)}
                    </Label>
                    {(isWide || !i) && (
                      <>
                        <Label at={{ x: (x + cut) / 2, y: parts.y }} dy={parts.dy} soft>
                          {isWide ? `${words.wait} ${seconds(first)}` : words.wait}
                        </Label>
                        <Label at={{ x: (cut + end) / 2, y: parts.y }} dy={parts.dy} soft>
                          {isWide ? `${words.ride} ${seconds(whole - first)}` : words.ride}
                        </Label>
                      </>
                    )}
                  </span>
                )
              })}
              <TimeAxis
                axis={axis}
                time={time}
                at={at}
                last={run.end}
                name={words.time}
                top={roofOf(house)}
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

/** The sign for a floor that is wanted, as it stands in the shafts. */
const wanted = (
  <Mark width={18} height={10}>
    <path className="dark" d="M-2.5 -2.5h5v5h-5z" />
  </Mark>
)

/** A bar for the average trip: how long it is, and where the wait ends in it. */
function barOf({ x, y, to, gap }: Bars, i: number, { wait, trip }: { wait: number; trip: number }) {
  const along = (time: number) => fmt(x + ((to - x) * time) / 90)
  return { x, y: y + i * gap, end: along(trip), cut: along(wait) }
}
