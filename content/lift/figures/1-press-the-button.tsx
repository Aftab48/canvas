'use client'

import { useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { measure } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Sheet, Stage } from '@/kit/Stage'
import * as lift from '@/lib/lift'
import { liftFigure1 as words } from '@/strings/en'
import { doorOf, traceOf, Walls, xOf, yOf, type Axis, type House } from './building'
import { ClockWords, FloorNumbers, Pen, RunButtons, TimeAxis, Trace } from './chart'
import { Lamps, Moving, While } from './moving'
import { HEIGHTS, PEN_TOP, PLACES } from './places'
import { sayMoment } from './say'
import { useRead, useRun, useTime, type Standing } from './time'

/** Where you stand, and where the two buttons take you. */
const FROM = 3
const UP = 7
const DOWN = 0

const RULES = ['collective', 'nearest'] as const
type Rule = (typeof RULES)[number]
const OTHER = { collective: 'nearest', nearest: 'collective' } as const

/** Everything the figure asks of a run. It asks once, when it loads, so a drag of the clock works nothing out again. */
function wayTo(to: number, rule: Rule) {
  const run = lift.simulate({ top: 8 }, [{ floor: 8, riders: [0] }], rule, [{ at: 0, from: FROM, to }])
  const [you, other] = run.people as [lift.Traveller, lift.Traveller]
  return { run, you, other, moments: lift.moments(run), last: lift.lastOut(run), outBefore: lift.outBefore(run)[you.id] }
}

/** The three ways this can go. A lift that goes down stops for somebody going down whatever its rule. */
const WAYS = { collective: wayTo(UP, 'collective'), nearest: wayTo(UP, 'nearest'), down: wayTo(DOWN, 'collective') }
type Way = keyof typeof WAYS

const AXES: Record<Layout['name'], Axis> = {
  narrow: { ...PLACES.narrow.axis, end: 60, ticks: [0, 20, 40, 60] },
  wide: { ...PLACES.wide.axis, end: 60, ticks: [0, 10, 20, 30, 40, 50, 60] },
}

const lineOf = (name: Layout['name'], { run, you }: (typeof WAYS)[Way]) =>
  traceOf(PLACES[name].house, AXES[name], run.lifts[0]!.track, run.lifts[0]!.floor, you.home)
const linesOf = (name: Layout['name']) => ({
  collective: lineOf(name, WAYS.collective),
  nearest: lineOf(name, WAYS.nearest),
  down: lineOf(name, WAYS.down),
})
const LINES = { narrow: linesOf('narrow'), wide: linesOf('wide') }

interface State extends Standing {
  /** The floor you want. Null until you have pressed. */
  to: typeof UP | typeof DOWN | null
  rule: Rule
  /** The ways that the clock has been through as far as the second you get there. */
  done: Record<Way, boolean>
}

type Action =
  | { type: 'press'; to: typeof UP | typeof DOWN }
  | { type: 'choose'; rule: Rule }
  | { type: 'play'; from: number }
  | { type: 'stand'; at: number }
  | { type: 'reset' }

const START: State = { to: null, rule: 'collective', at: 0, running: false, done: { collective: false, nearest: false, down: false } }

const wayOf = ({ to, rule }: Pick<State, 'to' | 'rule'>): Way => (to === DOWN ? 'down' : rule)

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'press':
      return { ...state, to: action.to, at: 0, running: true }
    case 'choose':
      return { ...state, rule: action.rule, at: 0, running: state.to !== null }
    case 'play':
      return { ...state, at: action.from, running: true }
    case 'stand': {
      const way = wayOf(state)
      return { ...state, at: action.at, running: false, done: { ...state.done, [way]: state.done[way] || action.at >= WAYS[way].you.home } }
    }
    case 'reset':
      return START
  }
}

export default function PressTheButton() {
  const [state, dispatch] = useReducer(reduce, START)
  const { to, rule, at, running, done } = state
  const isIdle = to === null
  const way = wayOf(state)
  const { run, you, other, moments, last, outBefore } = WAYS[way]

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.press, (now) => dispatch({ type: 'stand', at: now }))
  const isThere = useRead(time, (now) => !isIdle && now >= you.home) || done[way]
  const isOtherOut = useRead(time, (now) => !isIdle && now >= other.home) || done[way]

  /** The other way up, if it has been seen. */
  const past = to === UP && done[OTHER[rule]] ? OTHER[rule] : null
  const key = lift.tellPress(to, rule, isThere, past !== null)
  const moment = isIdle || running ? undefined : moments.find((one) => one.at === at)

  // Both let the clock stand first, so that a run that is cut short after you have got there counts as seen.
  const press = (floor: typeof UP | typeof DOWN) => {
    if (running) clock.pause()
    dispatch({ type: 'press', to: floor })
    clock.play(0, WAYS[wayOf({ to: floor, rule })].last)
  }
  const choose = (value: Rule) => {
    if (running) clock.pause()
    dispatch({ type: 'choose', rule: value })
    if (!isIdle) clock.play(0, WAYS[wayOf({ to, rule: value })].last)
  }
  const play = () => {
    const from = at < last ? at : 0
    dispatch({ type: 'play', from })
    clock.play(from, last)
  }

  const { after, notYet } = words.readouts
  const arrival = (label: string, { home }: lift.Traveller, isKnown: boolean) => (
    <Readout
      label={label}
      value={isKnown ? after(seconds(home)) : notYet}
      spoken={isKnown ? after(seconds(home, true)) : notYet}
      room={after(seconds(you.home))}
    />
  )

  return (
    <Figure
      ref={figure}
      number={1}
      title={words.title}
      caption={words.caption[key]}
      captionRoom={[words.caption.passed, words.caption.stopped]}
      description={words.description[key]}
      say={moment && sayMoment(words.say, moment, words.people, you.id)}
      hold={running}
      onReset={() => {
        clock.stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        <>
          <RunButtons
            running={running}
            disabled={isIdle}
            nextName={words.next.moment}
            onPlay={play}
            onPause={clock.pause}
            onNext={() => clock.seek(lift.nextTime(moments.map((one) => one.at), time.now))}
          >
            <button type="button" aria-label={words.pressUp} onClick={() => press(UP)}>
              {words.up}
            </button>
            <button type="button" aria-label={words.pressDown} onClick={() => press(DOWN)}>
              {words.down}
            </button>
          </RunButtons>
          <Choice label={words.does} options={RULES.map((value) => ({ value, text: words.rules[value] }))} value={rule} onChange={choose} />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[key]} room={words.verdict.same} />
          {arrival(words.readouts.you, you, isThere)}
          {arrival(words.readouts.other, other, isOtherOut)}
        </>
      }
      note={words.note}
    >
      <Stage
        {...HEIGHTS}
        print={isIdle ? 'rest' : way}
        marks={({ name }) => {
          const { house, chart, numbers, clock: corner } = PLACES[name]
          const axis = AXES[name]
          const { track, floor } = run.lifts[0]!
          const first = moments[0]!
          /** On one line these words would reach over the next level step, where the lift does stop, and name that. */
          const isShort = first.kind === 'pass' && name === 'narrow'
          return (
            <>
              {/* On a sheet of its own, which the small drawing on the contents page turns into. */}
              <Sheet x={house.left - 6} y={12} width={chart[1] - house.left + 6} height={house.ground - 4} still="lift">
                <Walls house={house} chart={chart} />
                {past && <path className="line-past" d={LINES[name][past]} />}
                {!isIdle && (
                  <>
                    <Trace d={LINES[name][way]} time={time} axis={axis} ahead={done[way]} />
                    <While time={time} from={first.at}>
                      <path className="leader-dot" d={`M${xOf(axis, first.at)} ${yOf(house, FROM)}h.01`} />
                    </While>
                    <Pen house={house} axis={axis} time={time} track={track} floor={floor} top={PEN_TOP} until={you.home} />
                    <Lamps house={house} run={run} time={time} own={to === UP ? 1 : -1} />
                  </>
                )}
                <Moving house={house} run={run} time={time} inked={you.id} stay wheels />
              </Sheet>
              <FloorNumbers house={house} x={numbers} />
              <While time={time} until={you.steppedIn}>
                <Name house={house} floor={FROM} />
              </While>
              <While time={time} from={last}>
                <Name house={house} floor={you.to} place={outBefore} />
              </While>
              {isIdle ? (
                // Beside the lift, where the line will start. Without JavaScript none ever will.
                <Label at={{ x: axis.from, y: yOf(house, house.top) }} dy={-10} anchor="start" soft className="needs-js">
                  {words.empty}
                </Label>
              ) : (
                <>
                  <While time={time} from={first.at}>
                    {/* With `wrap` its lines start at one edge. */}
                    <Label at={{ x: xOf(axis, first.at), y: yOf(house, FROM) }} dx={9} dy={isShort ? -18 : -10} anchor="start" wrap={isShort ? 120 : undefined}>
                      {isShort ? words.passShort(seconds(first.at)) : words.first[first.kind](seconds(first.at))}
                    </Label>
                  </While>
                  <While time={time} from={you.home}>
                    <Label {...outAt(name, axis, house, you)}>{words.out(seconds(you.home))}</Label>
                    <Mark at={{ x: xOf(axis, you.home), y: yOf(house, you.to) }} width={12} height={12}>
                      <circle className="live" stroke="none" r={4.5} />
                      <circle r={4.5} />
                    </Mark>
                  </While>
                </>
              )}
              <ClockWords time={time} at={corner} pace={words.pace(lift.PACE.press)} />
              <TimeAxis
                axis={axis}
                time={time}
                at={isIdle ? null : at}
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

/** "You", at the left of the reader for as long as they stand on a landing. `place` counts those who stand nearer to the doors. */
const Name = ({ house, floor, place = 0 }: { house: House; floor: number; place?: number }) => (
  <Label at={{ x: doorOf(house) - house.stand - place * house.gap - 0.19 * house.person, y: yOf(house, floor) }} dx={-6} dy={-12} anchor="end" bare strong>
    {words.you}
  </Label>
)

/** Where the words for getting out stand: over the end of the line, or over the ground beside it, where the narrow chart is short of room. */
function outAt(name: Layout['name'], axis: Axis, house: House, { home, to }: lift.Traveller) {
  const y = yOf(house, to)
  if (to === UP) return { at: { x: xOf(axis, home), y }, dx: 6, dy: -16, anchor: 'end' } as const
  return name === 'wide'
    ? ({ at: { x: xOf(axis, home), y }, dx: 8, dy: -16, anchor: 'start' } as const)
    : ({ at: { x: axis.to, y }, dx: 8, dy: -16, anchor: 'end' } as const)
}
