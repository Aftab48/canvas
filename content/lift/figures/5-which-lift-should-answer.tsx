'use client'

import { memo, useReducer, useRef } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { count as counted, fmt, list, measure } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Cross, Mark, Tick } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { moveTo } from '@/kit/objects/ways'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as lift from '@/lib/lift'
import { liftFigure5 as words } from '@/strings/en'
import { Body, doorOf, frostedYellow, leavesOf, roofOf, Walls, yOf, type House } from './building'
import { ClockWords, FloorNumbers } from './chart'
import { Lamps, Moved, Moving, Pressed, seatsIn } from './moving'
import { PanelArt, PanelButtons, type Panel } from './panel'
import { useRead, useRun, useTime, type Standing, type Time } from './time'

const COUNTS = [2, 3, 4] as const

/** The strips beside the building: a trip laid flat, one under the other. */
interface Strips {
  from: number
  y: number
  gap: number
  /** Units to a second. */
  scale: number
  /** The end of the empty line. */
  to: number
  /** The height of a box. */
  tall: number
  /** The height of the time and its pace, which stand under them. */
  clock: number
}

interface Places {
  house: House
  /** The same with one shaft each, because each lift has a run of its own. */
  each: readonly House[]
  strips: Strips
}

/** The longest that a lift can take. */
const LONGEST = 77

function placesOf(building: Omit<House, 'shafts'>, first: number, gap: number, strips: (count: number) => Omit<Strips, 'scale'>) {
  return COUNTS.map((count): Places => {
    const shafts = Array.from({ length: count }, (_, i) => first + i * gap)
    const { from, to, ...rest } = strips(count)
    return {
      house: { ...building, shafts },
      each: shafts.map((x) => ({ ...building, shafts: [x] })),
      strips: { ...rest, from, to, scale: (to - from) / LONGEST },
    }
  })
}

const PLACES: Record<Layout['name'], { by: Places[]; numbers: number; panel: Panel }> = {
  narrow: {
    by: placesOf(
      { top: 9, ground: 288, pitch: 27, left: 24, car: { width: 34, height: 23 }, person: 17, stand: 16, gap: 8 },
      78,
      46,
      // Four strips just fit. Fewer stand further apart, so that larger type has room under each.
      (count) => ({ from: 64 + 46 * count, to: 340, y: 62, gap: count < 4 ? 78 : 59, tall: 14, clock: 290 }),
    ),
    numbers: 12,
    panel: { plate: { x: 22, y: 340, width: 316, height: 105 }, x: 56, y: 369, across: 62, down: 50, columns: 5, radius: 18, spot: 50 },
  },
  wide: {
    by: placesOf(
      { top: 9, ground: 404, pitch: 36, left: 48, car: { width: 48, height: 30 }, person: 23, stand: 21, gap: 10 },
      150,
      72,
      (count) => ({ from: 142 + 72 * count, to: 632, y: 104, gap: 88, tall: 18, clock: 431 }),
    ),
    numbers: 28,
    panel: { plate: { x: 670, y: 44, width: 166, height: 362 }, x: 714, y: 90, across: 78, down: 70, columns: 2, radius: 25, spot: 66 },
  },
}

interface State extends Standing {
  /** Always four. The first `count` of them are in play. */
  lifts: readonly lift.Start[]
  count: (typeof COUNTS)[number]
  /** When each of those in play would come, worked out once for each change. */
  asked: lift.Asked
  /** The lift whose buttons show. */
  panel: number
  guess: number | null
  /** They have come once, so the strips aren't a secret any more. */
  looked: boolean
  /** They are on their way to you, or with you. Otherwise they stand where the reader has put them. */
  sent: boolean
  /** A lift as it was when it was taken hold of, because a finger that goes too far and comes back must not empty it. */
  held: lift.Start | null
  /** The floor that was pressed last. */
  fresh: number | null
  /** How often they have all come, so that each time is read out, also in the same words as the one before. */
  runs: number
}

type Action =
  | { type: 'send'; guess: number | null }
  | { type: 'stand' }
  | { type: 'back' }
  | { type: 'hold'; which: number }
  | { type: 'move'; which: number; floor: number }
  | { type: 'press'; floor: number }
  | { type: 'panel'; which: number }
  | { type: 'count'; count: State['count'] }
  | { type: 'reset' }

const LIFTS: readonly lift.Start[] = [{ floor: 9 }, { floor: 7, riders: [6] }, { floor: 3, riders: [5, 8] }, { floor: 0, riders: [2, 6] }]
const START: State = {
  lifts: LIFTS, count: 3, asked: lift.ask(LIFTS.slice(0, 3)), panel: 2,
  guess: null, looked: false, sent: false, held: null, fresh: null, at: 0, running: false, runs: 0,
}

/** The lifts are where the reader has put them, and nothing has been guessed about that. */
function set(state: State, lifts: State['lifts'], count = state.count): State {
  const asked = lift.ask(lifts.slice(0, count))
  // A lift that hasn't changed keeps its run, so that a drag draws only the lift in the hand.
  asked.lifts = asked.lifts.map((one, i) => (lifts[i] === state.lifts[i] && state.asked.lifts[i]) || one)
  return { ...state, lifts, count, asked, guess: null, sent: false, at: 0, running: false, fresh: null }
}

const put = (lifts: State['lifts'], which: number, start: lift.Start) => lifts.map((one, i) => (i === which ? start : one))

function reduce(state: State, action: Action): State {
  const { lifts, sent } = state
  switch (action.type) {
    case 'send':
      return { ...state, guess: action.guess, sent: true, at: 0, running: true }
    case 'stand':
      // Wherever the clock was cut short: there is no other way on from the middle of a run.
      return { ...state, at: state.asked.last, running: false, looked: true, runs: state.runs + 1 }
    case 'back':
      return { ...state, guess: null, sent: false, at: 0, running: false }
    case 'hold':
      return { ...state, held: lifts[action.which]!, panel: action.which, fresh: state.panel === action.which ? state.fresh : null }
    case 'move': {
      const { which, floor } = action
      // A press on a lift moves nothing yet, and a drag asks for the same floor many times over.
      if (floor === (sent ? lift.WAIT_ON : lifts[which]!.floor)) return state
      return set(state, put(lifts, which, lift.moveLift(state.held!, floor)))
    }
    case 'press': {
      const start = lift.pressFloor(lifts[state.panel]!, action.floor)
      return { ...set(state, put(lifts, state.panel, start)), fresh: start.riders!.includes(action.floor) ? action.floor : null }
    }
    case 'panel':
      return { ...state, panel: action.which, fresh: null }
    case 'count':
      return { ...set(state, lifts, action.count), panel: Math.min(state.panel, action.count - 1) }
    case 'reset':
      return START
  }
}

export default function WhichLiftShouldAnswer() {
  const [state, dispatch] = useReducer(reduce, START)
  const { lifts, count, asked, panel, guess, looked, sent, running, fresh, runs } = state
  const inPlay = asked.lifts
  const { key, near, soon } = lift.tellAnswer(asked)
  const soonest = inPlay[soon]!.seconds

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.answer, () => dispatch({ type: 'stand' }))
  /** The first is there, so the reader knows whether the guess was right. */
  const isFirstThere = useRead(time, (now) => running && now >= soonest) || (looked && !running)

  /** Whatever the reader changes, the clock lets go of the lifts first. */
  const change = (action: Action) => {
    clock.stop()
    dispatch(action)
  }
  const send = (which: number | null) => {
    change({ type: 'send', guess: which })
    clock.play(0, asked.last)
  }

  const target: Record<string, number> = {}
  inPlay.forEach(({ seconds, stops }, i) => {
    target[`${i} floor`] = sent ? lift.WAIT_ON : lifts[i]!.floor
    target[`${i} end`] = seconds
    for (const { floor, start, end } of stops) {
      target[`${i} ${floor} start`] = start
      target[`${i} ${floor} end`] = end
    }
  })
  const settled = useSettled(target, running)

  const timeOf = (which: number, spoken = false) => inSeconds(inPlay[which]!.seconds, spoken)
  const caption = {
    start: () => words.caption.start,
    unsent: () => words.caption.unsent,
    closest: () => words.caption.closest(near + 1, timeOf(near, true)),
    loses: () => {
      const { floors, stops } = asked.answers[near]!
      const where = floors ? words.where.away(counted(floors, ...words.floors).toLowerCase()) : words.where.here
      const sooner = inSeconds(inPlay[near]!.seconds - soonest, true)
      return words.caption.loses(near + 1, where, counted(stops.length, ...words.stops).toLowerCase(), soon + 1, sooner)
    },
  }[lift.sayAnswer(looked, lifts === LIFTS && count > 2, asked)]()

  const said = guess !== null && isFirstThere ? (lift.isSoonest(asked, guess) ? words.right(guess + 1, timeOf(guess, true)) : words.wrong(soon + 1, timeOf(soon, true))) : ''
  const stands = (i: number) => words.stands(lifts[i]!.floor, list([...(lifts[i]!.riders ?? [])].sort((a, b) => a - b).map(String)))
  const options = inPlay.map((_, i) => ({ value: String(i), text: words.lift(i + 1) }))

  return (
    <Figure
      ref={figure}
      number={5}
      title={words.title}
      caption={caption}
      captionRoom={[words.caption.start, words.caption.loses(3, words.where.away('three floors'), 'three stops', 1, inSeconds(30, true))]}
      description={words.description(
        inPlay.map((_, i) => words.describe.lift(i + 1, stands(i))).join(' '),
        looked ? inPlay.map((_, i) => words.describe.answer(i + 1, timeOf(i, true))).join(' ') : words.describe.unknown,
      )}
      say={running ? undefined : said || undefined}
      sayKey={runs}
      hold={running}
      onReset={() => change({ type: 'reset' })}
      controls={
        <>
          <Choice label={words.guess} options={options} value={guess === null ? null : String(guess)} onChange={(value) => send(Number(value))} help={said} />
          <button type="button" onClick={() => (sent ? change({ type: 'back' }) : send(null))}>
            {sent ? words.back : words.send}
          </button>
          <div className="control-columns">
            <Choice
              label={words.whose}
              spoken={words.whoseSpoken}
              options={options}
              value={String(panel)}
              onChange={(value) => dispatch({ type: 'panel', which: Number(value) })}
            />
            <Choice
              label={words.count}
              options={COUNTS.map((value) => ({ value: String(value), text: String(value) }))}
              value={String(count)}
              onChange={(value) => change({ type: 'count', count: Number(value) as State['count'] })}
            />
          </div>
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[running ? 'running' : looked ? key : 'start']} room={words.verdict.last} />
          <Readout
            label={words.readouts.soonest}
            value={looked || isFirstThere ? words.readouts.value(soon + 1, timeOf(soon)) : words.readouts.unknown}
            spoken={looked || isFirstThere ? words.readouts.value(soon + 1, timeOf(soon, true)) : words.readouts.unknown}
            room={words.readouts.unknown}
          />
          <Readout
            label={words.readouts.closest}
            value={looked ? words.readouts.value(near + 1, timeOf(near)) : words.readouts.lift(near + 1)}
            spoken={looked ? words.readouts.value(near + 1, timeOf(near, true)) : words.readouts.lift(near + 1)}
            room={words.readouts.value(4, inSeconds(LONGEST))}
          />
        </>
      }
      note={words.note}
    >
      <Stage
        wide={{ height: 456 }}
        narrow={{ height: 452 }}
        art={({ name }) => {
          const { by, panel: plate } = PLACES[name]
          const { house, each, strips } = by[COUNTS.indexOf(count)]!
          const { car, person, shafts, stand } = house
          const yOfCar = (floor: number) => Number(yOf(house, floor))
          return (
            <>
              <Walls house={house} across />
              <g transform={moveTo(doorOf(house) - stand, yOfCar(lift.WAIT_ON))}>
                <Body height={person} inked />
              </g>
              <Lamps house={house} run={inPlay[soon]!.run} time={time} />
              {inPlay.map(({ run, seconds }, i) => (
                <g key={i}>
                  {/* Up to the second before the doors are open for you, because then you are taken to get in and press 0. */}
                  <Pressed house={each[i]!} run={run} time={time} until={seconds - 1} />
                  {!running && <path className="line-context" d={`M${shafts[i]} ${roofOf(house)}V${fmt(yOfCar(settled[`${i} floor`]!) - car.height)}`} />}
                  {sent && (
                    <rect
                      className="line-past"
                      x={shafts[i]! - car.width / 2}
                      y={yOfCar(lifts[i]!.floor) - car.height}
                      width={car.width}
                      height={car.height}
                    />
                  )}
                </g>
              ))}
              {running && inPlay.map(({ run, seconds }, i) => <Moving key={i} house={each[i]!} run={run} time={time} without={0} until={seconds} picked={guess === i} />)}
              {inPlay.map(({ stops }, i) => (
                <Strip
                  key={i}
                  strips={strips}
                  row={i}
                  end={settled[`${i} end`]!}
                  stops={stops.map(({ floor }) => [settled[`${i} ${floor} start`]!, settled[`${i} ${floor} end`]!])}
                  time={running ? time : null}
                  looked={looked}
                />
              ))}
              <PanelArt panel={plate} first={0} lit={lifts[panel]!.riders ?? []} fresh={fresh} here={lifts[panel]!.floor} />
            </>
          )
        }}
        marks={({ name }) => {
          const { by, numbers, panel: plate } = PLACES[name]
          const { house, strips } = by[COUNTS.indexOf(count)]!
          const { car, ground, person, pitch, shafts, stand } = house
          const isWide = name === 'wide'
          const you = { x: doorOf(house) - stand, y: yOf(house, lift.WAIT_ON) }
          const middle = (floor: number) => ground - floor * pitch - car.height / 2
          return (
            <>
              <FloorNumbers house={house} x={numbers} />
              {isWide ? (
                <Label at={{ x: you.x - 0.19 * person, y: you.y }} dx={-6} dy={-10} anchor="end" bare strong>
                  {words.you}
                </Label>
              ) : (
                <Label at={you} dy={10} bare strong>
                  {words.you}
                </Label>
              )}
              {shafts.map((x, i) => (
                <Label key={i} at={{ x, y: ground }} dy={12} strong={panel === i} soft={panel !== i}>
                  {isWide ? words.lift(i + 1) : i + 1}
                </Label>
              ))}
              <Label at={{ x: strips.from, y: strips.y - (isWide ? 0 : 48) }} dy={isWide ? -40 : 0} anchor="start" soft>
                {words.reaches}
              </Label>
              {inPlay.map(({ seconds, stops }, i) => (
                <StripWords
                  key={i}
                  strips={strips}
                  row={i}
                  seconds={seconds}
                  soonest={soonest}
                  stops={stops.map(({ floor }) => [floor, (settled[`${i} ${floor} start`]! + settled[`${i} ${floor} end`]!) / 2])}
                  time={time}
                  known={looked}
                  running={running}
                  mark={lift.markAnswer(asked, i, guess)}
                  guessed={guess === i}
                />
              ))}
              <ClockWords
                time={time}
                at={{ x: strips.from, y: strips.clock }}
                pace={(isWide ? words.pace : words.paceShort)(lift.PACE.answer)}
                beside={isWide ? 44 : undefined}
              />
              {!running &&
                inPlay.map(({ run, seconds }, i) => (
                  <Handle
                    key={i}
                    name={words.lift(i + 1)}
                    value={sent ? words.arrived : stands(i)}
                    at={{ x: shafts[i]!, y: middle(sent ? lift.WAIT_ON : lifts[i]!.floor) }}
                    move={{ kind: 'line', axis: 'y', step: pitch, from: middle(0), to: middle(lift.ANSWER_TOP), snap: true }}
                    look={{ ...car, units: true, square: true }}
                    touch={{ width: 44, height: 44 }}
                    onMove={({ y }, { phase, by: hand }) => {
                      if (phase === 'start' || hand === 'key') dispatch({ type: 'hold', which: i })
                      dispatch({ type: 'move', which: i, floor: Math.round((middle(0) - y) / pitch) })
                    }}
                  >
                    <Standstill house={house} run={run} at={sent ? seconds : 0} />
                  </Handle>
                ))}
              <PanelButtons
                panel={plate}
                title={words.panel(panel + 1)}
                first={0}
                lit={lifts[panel]!.riders ?? []}
                fresh={fresh}
                here={lifts[panel]!.floor}
                name={words.floor}
                onPress={(floor) => change({ type: 'press', floor })}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}

const inSeconds = (value: number, spoken = false) => measure(String(value), 's', spoken)

/** A lift that stands still, as the reader can take hold of it: yellow, with whoever is inside behind its doors. */
const Standstill = memo(function Standstill({ house: { car, person }, run, at }: { house: House; run: lift.Run; at: number }) {
  const { lifts, people } = lift.look(run, at)
  const seats = seatsIn(run)
  const box = { x: -car.width / 2, y: -car.height / 2, width: car.width, height: car.height }
  return (
    <Mark units width={car.width} height={car.height}>
      <rect className="live" stroke="none" {...box} />
      <g className="on-signal" transform={moveTo(0, car.height / 2)}>
        {people.map(
          // Whoever gets out on your floor is still inside, and you are still on the landing.
          ({ through }, id) =>
            id > 0 &&
            through === 1 && (
              <g key={id} transform={moveTo(seats[id]! * car.width, 0)}>
                <Body height={person} />
              </g>
            ),
        )}
        {leavesOf(car, lifts[0]!.doors).map((leaf, side) => (
          <rect key={side} {...frostedYellow} {...leaf} />
        ))}
      </g>
      <rect {...box} />
    </Mark>
  )
})

interface StripProps {
  strips: Strips
  row: number
  end: number
  stops: readonly (readonly [start: number, end: number])[]
  /** The clock, while it draws the strip. */
  time: Time | null
  looked: boolean
}

/** A lift's trip to you laid flat: a line while it rides, a box while its doors are open for somebody else, an upright for you. */
function Strip({ strips: { from, to, y: first, gap, tall, scale }, row, end, stops, time, looked }: StripProps) {
  const y = first + row * gap
  const x = (seconds: number) => fmt(from + seconds * scale)
  const trip = (
    <>
      <path d={`M${from} ${y}H${x(end)}M${x(end)} ${y - tall / 2}v${tall}`} />
      {stops.map(([start, shut], i) => (
        <rect key={i} className="solid" x={x(start)} y={y - tall / 2} width={fmt(x(shut) - x(start))} height={tall} />
      ))}
    </>
  )
  return (
    <>
      <path className="line-context" style={{ strokeWidth: 'var(--line-fine)' }} d={`M${from} ${y}H${to}`} />
      {looked && (time ? <g className="line-context">{trip}</g> : trip)}
      {time && (
        // A window over it, as wide as the time.
        <Moved as="svg" time={time} height={y + gap} at={(now) => ({ width: fmt(Number(x(now)) + 1) })}>
          {trip}
        </Moved>
      )}
    </>
  )
}

interface StripWordsProps {
  strips: Strips
  row: number
  seconds: number
  soonest: number
  /** The floor of each stop, and the middle of its box in seconds. */
  stops: readonly (readonly [floor: number, middle: number])[]
  time: Time
  known: boolean
  running: boolean
  mark: ReturnType<typeof lift.markAnswer>
  guessed: boolean
}

/** What stands over a strip, on it and under it. While the clock runs for the first time each comes when it is known. */
function StripWords({ strips: { from, y: first, gap, scale }, row, seconds, soonest, stops, time, known, running, mark, guessed }: StripWordsProps) {
  const at = { x: from, y: first + row * gap }
  const passed = useRead(time, (now) => (running ? stops.filter(([, middle]) => now >= middle).length : 0))
  const isThere = useRead(time, (now) => running && now >= seconds) || known
  const isDecided = useRead(time, (now) => running && now >= soonest) || (known && !running)
  const isShown = mark === 'soonest' ? isDecided && isThere : isDecided && mark
  return (
    <>
      <Label at={at} dy={-18} anchor="start">
        {words.strip(row + 1, isThere ? inSeconds(seconds) : words.unknown)}
      </Label>
      {stops.slice(0, known ? undefined : passed).map(([floor, middle]) => (
        <Label key={floor} at={{ x: from + middle * scale, y: at.y }} bare>
          {floor}
        </Label>
      ))}
      {(guessed || isShown) && (
        <Label at={at} dy={18} anchor="start" strong>
          {guessed ? words.guessed : words.first} {isShown && (mark === 'soonest' ? <Tick /> : <Cross />)}
        </Label>
      )}
    </>
  )
}
