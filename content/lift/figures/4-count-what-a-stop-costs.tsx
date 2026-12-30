'use client'

import { useMemo, useReducer, useRef } from 'react'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { count, fmt, list, measure } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import * as lift from '@/lib/lift'
import { liftFigure4 as words } from '@/strings/en'
import { Walls, xOf, yOf, type Axis, type House } from './building'
import { ClockWords, FloorNumbers, Pen, RunButtons, TimeAxis, Trace } from './chart'
import { Moving } from './moving'
import { PanelArt, PanelButtons, type Panel } from './panel'
import { sayMoment } from './say'
import { useRun, useTime, type Standing } from './time'

interface Places {
  house: House
  axis: Axis
  numbers: number
  clock: Point
  /** How far up the hairline goes. The line that measures the stops ends at it. */
  top: number
  panel: Panel
}

const PLACES: Record<Layout['name'], Places> = {
  narrow: {
    house: { top: 10, ground: 270, pitch: 23, left: 26, shafts: [62], car: { width: 24, height: 20 }, person: 16, stand: 8, gap: 8 },
    axis: { from: 102, to: 338, y: 300, end: 130, ticks: [0, 40, 80, 120] },
    numbers: 12,
    clock: { x: 26, y: 302 },
    top: 14,
    panel: { plate: { x: 22, y: 365, width: 316, height: 105 }, x: 56, y: 394, across: 62, down: 50, columns: 5, radius: 18, spot: 50 },
  },
  wide: {
    house: { top: 10, ground: 376, pitch: 31, left: 48, shafts: [92], car: { width: 32, height: 26 }, person: 21, stand: 8, gap: 8 },
    axis: { from: 148, to: 612, y: 406, end: 130, ticks: [0, 20, 40, 60, 80, 100, 120] },
    numbers: 28,
    clock: { x: 48, y: 409 },
    top: 20,
    panel: { plate: { x: 670, y: 35, width: 166, height: 371 }, x: 714, y: 83, across: 78, down: 71, columns: 2, radius: 25, spot: 66 },
  },
}

interface State extends Standing {
  /** The trip as it is set, worked out once for each change. */
  ride: lift.Ride
  /** What the reader changed last, and the floor if that was a stop. */
  last: 'stop' | 'speed' | null
  fresh: number | null
  /** The clock has been taken to where it stands, by hand or by a run. After a change it stands at the end without that. */
  told: boolean
  /** How many runs have come to their end, so that each is read out, also in the same words as the one before. */
  runs: number
}

type Action =
  | { type: 'press'; floor: number }
  | { type: 'speed'; speed: number }
  | { type: 'play'; from: number }
  | { type: 'stand'; at: number }
  | { type: 'reset' }

const FIRST = lift.ride([2, 4, 6, 8])
// The clock stands at the end, where the whole line is drawn. So it does after every change.
const START: State = { ride: FIRST, at: FIRST.last, running: false, last: null, fresh: null, told: false, runs: 0 }

function reduce(state: State, action: Action): State {
  const { stops, speed } = state.ride
  switch (action.type) {
    case 'press': {
      const isOn = !stops.includes(action.floor)
      const ride = lift.ride(isOn ? [...stops, action.floor].sort((a, b) => a - b) : stops.filter((floor) => floor !== action.floor), speed)
      return { ...state, ride, at: ride.last, running: false, last: 'stop', fresh: isOn ? action.floor : null, told: false }
    }
    case 'speed': {
      const ride = lift.ride(stops, action.speed)
      return { ...state, ride, at: ride.last, running: false, last: 'speed', fresh: null, told: false }
    }
    case 'play':
      return { ...state, at: action.from, running: true }
    case 'stand':
      return { ...state, at: action.at, running: false, told: true, runs: state.runs + Number(state.running && action.at === state.ride.last) }
    case 'reset':
      return START
  }
}

/** A line through the heights of `climb`, at the times it has for them. */
const lineOf = (house: House, axis: Axis, times: readonly number[]) =>
  times.map((time, i) => `${i ? 'L' : 'M'}${xOf(axis, time)} ${yOf(house, lift.CLIMB[i]!)}`).join('')

/** The time that a lift stands on a floor, as a bar on its line. */
const stepOf = (house: House, axis: Axis, floor: number, from: number, to: number) => ({
  x: xOf(axis, from),
  y: Number(yOf(house, floor)) - 3,
  width: fmt(xOf(axis, to) - xOf(axis, from)),
  height: 6,
})

export default function CountWhatAStopCosts() {
  const [{ ride, at, running, last, fresh, told, runs }, dispatch] = useReducer(reduce, START)
  const { stops, speed, seconds, direct, lost, moments, run } = ride

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, { at, running }, lift.PACE.trip, (now) => dispatch({ type: 'stand', at: now }))
  /** The whole line has been drawn, and the pen is off the paper. */
  const isWhole = !running && at === ride.last
  const moment = told && !running ? moments.find((one) => one.at === at) : undefined

  const plain = useMemo(() => lift.ride([], speed), [speed])
  const target = useMemo(
    () => Object.fromEntries([['direct', plain.last], ...lift.climb(ride).map((when, i) => [i, when]), ...lift.climb(plain).map((when, i) => [`plain ${i}`, when])]),
    [ride, plain],
  )
  // A new stop opens as a step in the line, and pushes the rest of the trip along.
  const settled = useSettled(target as Record<string, number>)
  const times = lift.CLIMB.map((_, i) => settled[i]!)
  const plainTimes = lift.CLIMB.map((_, i) => settled[`plain ${i}`]!)
  const end = times.at(-1)!
  const step = fresh === null ? -1 : lift.CLIMB.indexOf(fresh)

  /** The clock lets go before anything else changes. */
  const change = (action: Action) => {
    if (running) clock.pause()
    dispatch(action)
  }
  const play = () => {
    const from = at < ride.last ? at : 0
    dispatch({ type: 'play', from })
    clock.play(from, ride.last)
  }

  const key = lift.sayTrip(last, stops, speed)
  const metres = metresOf(speed)
  const caption = {
    start: () => words.caption.start,
    none: () => words.caption.none(seconds),
    one: () => words.caption.one(lost, direct),
    some: () => words.caption.some(count(stops.length, ...words.stops), lost, direct),
    speed: () => words.caption.speed(metres, seconds, lift.trip(0, lift.RIDE_TO, stops).seconds),
    'speed-same': () => words.caption['speed-same'](metres, seconds),
  }[key]()

  return (
    <Figure
      ref={figure}
      number={4}
      title={words.title}
      caption={caption}
      captionRoom={[words.caption.start]}
      description={words.description(stops.length ? words.descriptionStops(list(stops.map(String)), stops.length === 1) : '', seconds, direct)}
      say={moment && sayMoment(words.say, moment, [words.you], 0)}
      sayKey={runs}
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
          <Slider
            label={words.speed}
            value={speed}
            min={1}
            max={3}
            step={0.25}
            unit={words.unit(speed)}
            spoken={metresOf}
            onChange={(value) => change({ type: 'speed', speed: value })}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[lift.tellTrip(ride)]} room={words.verdict.stops} />
          <Readout label={words.readouts.trip} value={inSeconds(seconds)} spoken={inSeconds(seconds, true)} room={inSeconds(100)} />
          <Readout label={words.readouts.stop} value={inSeconds(ride.stop)} spoken={inSeconds(ride.stop, true)} room={inSeconds(10.5)} />
          <Readout label={words.readouts.worth} value={ride.worth} unit={words.readouts.floors} room={`10.5\u00a0${words.readouts.floors}`} />
        </>
      }
      keyItems={[
        {
          mark: (
            <Mark width={24} height={8}>
              <path className="line-past" d="M-12 0H12" />
            </Mark>
          ),
          text: words.key,
          gone: lost === 0,
        },
      ]}
      note={words.note}
    >
      <Stage
        wide={{ height: 456 }}
        narrow={{ height: 478 }}
        art={({ name }) => {
          const { house, axis, top, panel } = PLACES[name]
          const line = lineOf(house, axis, times)
          return (
            <>
              <Walls house={house} chart={[axis.from - 6, axis.to]} />
              {lost > 0 && <path className="line-past" d={lineOf(house, axis, plainTimes)} />}
              {isWhole ? (
                <>
                  <path d={line} />
                  <path className="line-detail" d={`M${xOf(axis, end)} ${top}V${axis.y}`} />
                </>
              ) : (
                <>
                  <Trace d={line} time={time} axis={axis} ahead />
                  <Pen house={house} axis={axis} time={time} track={run.lifts[0]!.track} floor={0} top={top} />
                </>
              )}
              {step >= 0 && (
                <g key={fresh}>
                  <rect className="live" stroke="none" {...stepOf(house, axis, fresh!, times[step]!, times[step + 1]!)} />
                  <rect className="line-detail" {...stepOf(house, axis, fresh!, times[step]!, times[step + 1]!)} />
                </g>
              )}
              <Moving house={house} run={run} time={time} inked={0} />
              <PanelArt panel={panel} first={1} lit={[...stops, lift.RIDE_TO]} fresh={fresh} />
            </>
          )
        }}
        marks={({ name }) => {
          const { house, axis, numbers, clock: corner, top, panel } = PLACES[name]
          const measured = Number(yOf(house, lift.RIDE_TO)) - 11
          return (
            <>
              <FloorNumbers house={house} x={numbers} every={2} />
              {lost > 0 && (
                <Dimension from={{ x: xOf(axis, settled.direct!), y: measured }} to={{ x: xOf(axis, end), y: measured }}>
                  {inSeconds(lost)}
                </Dimension>
              )}
              <ClockWords time={time} at={corner} pace={words.paceShort(lift.PACE.trip)} />
              <TimeAxis
                axis={axis}
                time={time}
                at={at}
                last={ride.last}
                name={words.time}
                top={top}
                onSeek={clock.seek}
                onHold={() => running && clock.pause()}
              />
              <PanelButtons
                panel={panel}
                title={words.panel}
                first={1}
                lit={[...stops, lift.RIDE_TO]}
                fresh={fresh}
                fixed={lift.RIDE_TO}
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
const metresOf = (speed: number) => `${speed} ${words.unit(speed)}`
