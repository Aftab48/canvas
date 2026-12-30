'use client'

import { memo, useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { duration, measure } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Arrowhead, Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Scale } from '@/kit/Scale'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import * as lift from '@/lib/lift'
import { liftFigure7 as words } from '@/strings/en'
import { doorOf, roofOf, Walls, yOf, type Axis, type House } from './building'
import { ClockWords, FloorNumbers, RunButtons, TimeAxis } from './chart'
import { CURVE_TOP, lineOf, xOfCrowd, yOfWait, type Curve } from './curve'
import { Moving } from './moving'
import { useRead, useRun, useTime, type Playing, type Time } from './time'

const PEOPLE = [2, 4, 6, 8, 10, 12, 14, 16]
const LIFTS = ['1', '2', '3', '4'] as const
const TIMES = ['morning', 'lunch', 'evening'] as const
const RULES = ['collective', 'grouped'] as const
const PARKS = { stay: null, ground: 0, middle: 5 } as const
const PARTS = ['lifts', 'when', 'rule', 'park'] as const

/** People come for 20 minutes, and the clock goes on for one more. */
const MINUTES = 20
const END = 1260
const STOPS = lift.stepsTo(END, 60)
/** Seconds to an arrow key on the clock, and to a change of what it says. */
const STEP = 10

interface Settings {
  lifts: number
  when: (typeof TIMES)[number]
  rule: (typeof RULES)[number]
  park: keyof typeof PARKS
}

/** The runs behind one curve, in the order of PEOPLE. Each is worked out once, and then a drag only looks it up. */
const curves = new Map<string, lift.Run[]>()
const nameOf = ({ lifts, when, rule, park }: Settings) => [lifts, when, rule, park].join()

function runsOf(settings: Settings) {
  const name = nameOf(settings)
  if (!curves.has(name)) curves.set(name, [])
  return curves.get(name)!
}

function runOf(settings: Settings, perMinute: number) {
  const { lifts, when, rule, park } = settings
  return (runsOf(settings)[PEOPLE.indexOf(perMinute)] ??= lift.simulate(
    { top: 10, park: PARKS[park] },
    Array.from({ length: lifts }, () => ({ floor: 0 })),
    rule,
    lift.crowd({ top: 10, when, perMinute, minutes: MINUTES, seed: 194 }),
  ))
}

/** Works out what is missing of these curves, one point to a frame and from left to right, so that a press is answered first. */
function useCurves(wanted: readonly (Settings | null)[]) {
  const [, setDone] = useState(0)
  const latest = useRef(wanted)
  useEffect(() => {
    latest.current = wanted
  })
  const names = wanted.map((settings) => settings && nameOf(settings)).join(' ')
  useEffect(() => {
    let frame = requestAnimationFrame(function step() {
      for (const settings of latest.current) {
        const next = settings && PEOPLE.find((_, i) => !runsOf(settings)[i])
        if (!next) continue
        runOf(settings, next)
        setDone((done) => done + 1)
        frame = requestAnimationFrame(step)
        return
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [names])
}

const START: State = {
  perMinute: 8,
  settings: { lifts: 3, when: 'morning', rule: 'collective', park: 'stay' },
  part: 'lifts',
  before: null,
  last: null,
  at: 600,
  running: false,
  runs: 0,
  stood: false,
}
// The curve at rest is there from the start, in the server's drawing too.
for (const perMinute of PEOPLE) runOf(START.settings, perMinute)

interface State extends Playing {
  perMinute: number
  settings: Settings
  /** Which of the settings is open. */
  part: (typeof PARTS)[number]
  /** The settings before the last change of one of them, for the dashed curve. */
  before: Settings | null
  last: 'crowd' | keyof Settings | null
  /** The reader has just put the clock somewhere, or it has come to its end. Then the figure says who is where. */
  stood: boolean
}

type Change = { [K in keyof Settings]: { key: K; value: Settings[K] } }[keyof Settings]

type Action =
  | { type: 'crowd'; perMinute: number; at: number }
  | { type: 'set'; change: Change; at: number }
  | { type: 'part'; part: State['part'] }
  | { type: 'play'; from: number }
  | { type: 'stand'; at: number }
  | { type: 'reset' }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    // Both stop a run where it is.
    case 'crowd':
      if (action.perMinute === state.perMinute) return state
      return { ...state, perMinute: action.perMinute, last: 'crowd', at: action.at, running: false, stood: false }
    case 'set': {
      const { key, value } = action.change
      return { ...state, settings: { ...state.settings, [key]: value }, before: state.settings, last: key, at: action.at, running: false, stood: false }
    }
    case 'part':
      return { ...state, part: action.part }
    case 'play':
      return { ...state, at: action.from, running: true, runs: state.runs + 1 }
    case 'stand':
      return { ...state, at: action.at, running: false, stood: true }
    case 'reset':
      return START
  }
}

interface Places {
  /** One building for each number of lifts. With fewer of them the landings are longer. */
  houses: House[]
  axis: Axis
  numbers: number
  clock: Point
  curve: Curve
  /** The name of the lower axis: the edge it starts from when narrow, and the one it ends at when wide. */
  crowd: number
}

const housesOf = (house: House) => LIFTS.map((_, i) => ({ ...house, shafts: house.shafts.slice(3 - i) }))
const axisOf = (axis: Pick<Axis, 'from' | 'to' | 'y'>): Axis => ({
  ...axis,
  end: END,
  ticks: [0, 300, 600, 900, 1200],
  format: (time) => (time === 1200 ? measure('20', 'min') : String(time / 60)),
})

const PLACES: Record<Layout['name'], Places> = {
  narrow: {
    houses: housesOf({ top: 10, ground: 252, pitch: 20, left: 24, shafts: [208, 248, 288, 328], car: { width: 34, height: 17 }, person: 13, stand: 6, gap: 5.8 }),
    axis: axisOf({ from: 30, to: 336, y: 280 }),
    numbers: 10,
    clock: { x: 24, y: 16 },
    curve: { from: 76, to: 336, bottom: 396, top: 338, y: 410, ticks: [2, 6, 10, 14] },
    crowd: 8,
  },
  wide: {
    houses: housesOf({ top: 10, ground: 376, pitch: 31, left: 48, shafts: [250, 308, 366, 424], car: { width: 50, height: 27 }, person: 19, stand: 6, gap: 8.4 }),
    axis: axisOf({ from: 54, to: 446, y: 406 }),
    numbers: 28,
    clock: { x: 48, y: 14 },
    curve: { from: 572, to: 836, bottom: 376, top: 60, y: 406, ticks: PEOPLE },
    crowd: 546,
  },
}

/** How many people fit in a queue, with room at the wall for the number of the rest. */
const roomIn = (house: House) => Math.floor((doorOf(house) - house.stand - house.left - 48) / house.gap) + 1

/** The clock says every tenth second, on the drawing and aloud. */
const spokenTime = (time: number) => duration(Math.floor(time / STEP) * STEP * 1000, { spoken: true })
/** A wait in seconds as long as it is under two minutes, and then in both. */
const waitFor = (seconds: number, spoken = false) =>
  Math.round(seconds) < 120 ? measure(String(Math.round(seconds)), 's', spoken) : duration(Math.round(seconds) * 1000, { spoken })
/** The same in a sentence, where a single unit is written out, on one line with its number. */
const inWords = (seconds: number) => waitFor(seconds, Math.round(seconds) < 120).replace(' seconds', '\u00a0seconds')
/** As wide as a wait can print: 25 min 10 s, the longest average of all. */
const WIDEST = waitFor(1510)

function captionFor({ perMinute, settings, before, last }: State, run: lift.Run) {
  const { caption, what } = words
  const [crowd, lifts, wait] = [words.crowdAt(perMinute), words.count[settings.lifts - 1]!, inWords(run.averageWait)]
  const old = before && runOf(before, perMinute)
  const key = lift.sayBuilding(last === null || last === 'crowd' ? last : 'setting', run, old)
  const change = () => {
    if (last === 'when') return what.when[settings.when]
    if (last === 'rule') return what.rule[settings.rule]
    return last === 'park' ? what.park[settings.park] : what.lifts(lifts)
  }
  switch (key) {
    case 'start':
      return caption.start
    case 'swamped':
      return caption.swamped(crowd, lifts, lift.waitingAt(run, MINUTES * 60))
    case 'changed':
      return caption.changed(change(), inWords(old!.averageWait), wait)
    case 'same':
      return caption.same(change(), wait)
    default:
      return caption[key](crowd, lifts, wait, inWords(run.longestWait))
  }
}

/** The settings, of which one is open. All of them lie on one place, so that the row keeps the height of the tallest. */
const Controls = memo(function Controls({ settings, part, onPart, onSet }: Pick<State, 'settings' | 'part'> & { onPart: (part: State['part']) => void; onSet: (change: Change) => void }) {
  const { lifts, when, rule, park } = settings
  const choices = {
    lifts: (
      <Choice label={words.lifts} options={LIFTS.map((value) => ({ value, text: value }))} value={LIFTS[lifts - 1]!} onChange={(value) => onSet({ key: 'lifts', value: Number(value) })} />
    ),
    when: <Choice label={words.when} options={TIMES.map((value) => ({ value, text: words.times[value] }))} value={when} onChange={(value) => onSet({ key: 'when', value })} />,
    rule: <Choice label={words.landing} options={RULES.map((value) => ({ value, text: words.rules[value] }))} value={rule} onChange={(value) => onSet({ key: 'rule', value })} />,
    park: (
      <Choice
        label={words.park}
        options={(['stay', 'ground', 'middle'] as const).map((value) => ({ value, text: words.parks[value] }))}
        value={park}
        onChange={(value) => onSet({ key: 'park', value })}
      />
    ),
  }
  return (
    <>
      <Choice label={words.part} options={PARTS.map((value) => ({ value, text: words.parts[value] }))} value={part} onChange={onPart} />
      <div style={{ display: 'grid' }}>
        {PARTS.map((one) => (
          <div key={one} style={{ gridRowStart: 1, gridColumnStart: 1, visibility: one === part ? 'visible' : 'hidden' }}>
            {choices[one]}
          </div>
        ))}
      </div>
    </>
  )
})

export default function RunTheBuilding() {
  const [state, dispatch] = useReducer(reduce, START)
  const { perMinute, settings, part, before, last, at, running, stood } = state
  const run = runOf(settings, perMinute)
  const wait = run.averageWait
  const key = lift.tellBuilding(run)
  const isAlone = settings.lifts === 1
  useCurves([settings, before])

  const figure = useRef<HTMLElement>(null)
  const time = useTime(START.at)
  const clock = useRun(figure, time, state, lift.PACE.building, (now) => dispatch({ type: 'stand', at: now }))
  const { stop, pause, seek } = clock
  const hold = useCallback(() => running && pause(), [running, pause])
  const openPart = useCallback((value: State['part']) => dispatch({ type: 'part', part: value }), [])
  const set = useCallback(
    (change: Change) => {
      stop()
      dispatch({ type: 'set', change, at: time.now })
    },
    [stop, time],
  )
  const play = () => {
    const from = at < END ? at : 0
    dispatch({ type: 'play', from })
    clock.play(from, END)
  }

  const isStop = stood && !running && STOPS.includes(at)
  const { waiting, inside } = lift.peopleAt(run, at)
  const { is: describe, when: whens, rule: rules, park: parks } = words.description
  const lifts = words.count[settings.lifts - 1]!

  return (
    <Figure
      ref={figure}
      number={7}
      title={words.title}
      caption={captionFor(state, run)}
      captionRoom={[words.caption.start]}
      description={describe(lifts, whens[settings.when], words.crowdAt(perMinute), rules[settings.rule], parks[settings.park], waitFor(wait, true))}
      say={isStop ? words.say(spokenTime(at), String(waiting), String(inside), isAlone) : undefined}
      sayKey={state.runs}
      hold={running}
      onReset={() => {
        stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        <>
          <RunButtons
            running={running}
            nextName={words.next.minute}
            onPlay={play}
            onPause={pause}
            onNext={() => seek(lift.nextTime(STOPS, time.now))}
          />
          <Controls settings={settings} part={part} onPart={openPart} onSet={set} />
        </>
      }
      readouts={
        <>
          <Readout value={words[isAlone ? 'verdictAlone' : 'verdict'][key]} tone={key === 'swamped' ? 'fault' : undefined} room={words.verdict.slow} />
          <Readout label={words.readouts.average} value={waitFor(wait)} spoken={waitFor(wait, true)} room={WIDEST} />
          <Readout label={words.readouts.longest} value={waitFor(run.longestWait)} spoken={waitFor(run.longestWait, true)} room={WIDEST} />
        </>
      }
      keyItems={[{ mark: dashed, text: words.key, gone: !before }]}
      note={words.note}
    >
      <Stage
        wide={{ height: 456 }}
        narrow={{ height: 448 }}
        print={nameOf(settings)}
        art={({ name }) => {
          const { houses, curve } = PLACES[name]
          const house = houses[settings.lifts - 1]!
          const [x, y] = [xOfCrowd(curve, perMinute), yOfWait(curve, wait)]
          const averages = (of: Settings) => PEOPLE.map((_, i) => runsOf(of)[i]?.averageWait)
          return (
            <>
              <Walls house={house} />
              <Moving house={house} run={run} time={time} room={roomIn(house)} />
              <path
                className="line-context"
                style={vars({ strokeWidth: 'var(--line-fine)' })}
                d={[0, 30, 60, 90, CURVE_TOP].map((value) => `M${curve.from} ${yOfWait(curve, value)}H${curve.to}`).join('')}
              />
              {/* A window over the lines, because the longest waits go far off the paper. */}
              <svg
                aria-hidden="true"
                x={curve.from - 4}
                y={curve.top}
                width={curve.to - curve.from + 8}
                height={curve.y - curve.top}
                viewBox={`${curve.from - 4} ${curve.top} ${curve.to - curve.from + 8} ${curve.y - curve.top}`}
              >
                {before && <path className="line-past" d={lineOf(curve, PEOPLE, averages(before))} />}
                <path d={lineOf(curve, PEOPLE, averages(settings))} />
              </svg>
              <path className="line-detail" d={`M${x} ${curve.y}V${y}`} />
              {wait <= CURVE_TOP && (
                <>
                  <circle className={last ? 'live' : 'solid'} stroke="none" cx={x} cy={y} r={name === 'wide' ? 6 : 4.5} />
                  <circle cx={x} cy={y} r={name === 'wide' ? 6 : 4.5} />
                </>
              )}
            </>
          )
        }}
        marks={({ name, px }) => {
          const { houses, axis, numbers, clock: corner, curve, crowd } = PLACES[name]
          const house = houses[settings.lifts - 1]!
          const isWide = name === 'wide'
          const step = (curve.to - curve.from) / (PEOPLE.length - 1)
          const point = { x: xOfCrowd(curve, perMinute), y: yOfWait(curve, wait) }
          return (
            <>
              <Paper curve={curve} crowd={crowd} isWide={isWide} />
              {/* Written before the clock's, because it is the first thing to try, and gets the small move and the focus after Reset. */}
              <Handle
                order={1}
                name={words.crowd}
                value={words.crowdAt(perMinute)}
                at={{ x: point.x, y: curve.y }}
                move={{ kind: 'line', axis: 'x', step, from: curve.from, to: curve.to, snap: true }}
                catches={{ x: curve.from, y: curve.top, width: curve.to - curve.from, height: curve.y - curve.top }}
                onMove={({ x }) => {
                  stop()
                  dispatch({ type: 'crowd', perMinute: PEOPLE[Math.round((x - curve.from) / step)]!, at: time.now })
                }}
              />
              {wait > CURVE_TOP && <Arrowhead at={point} from={{ x: point.x, y: curve.y }} className="line-detail" />}
              <Label {...valueAt(curve, point, perMinute, wait, runsOf(settings)[1]?.averageWait ?? wait, px)} strong>
                {waitFor(wait)}
              </Label>
              <FloorNumbers house={house} x={numbers} every={2} />
              <Rest house={house} run={run} time={time} />
              <ClockWords time={time} at={corner} beside={96} pace={words.pace(lift.PACE.building)} step={STEP} format={(value) => duration(value * 1000)} />
              <TimeAxis
                axis={axis}
                time={time}
                at={at}
                last={END}
                step={STEP}
                name={words.time}
                spoken={spokenTime}
                top={roofOf(house)}
                onSeek={seek}
                onHold={hold}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}

/** The sign for the curve as it was. */
const dashed = (
  <Mark width={18} height={10}>
    <path className="line-past" d="M-9 0H9" />
  </Mark>
)

/** The two scales of the curve and their names, which no change of the reader's touches. */
const Paper = memo(function Paper({ curve, crowd, isWide }: { curve: Curve; crowd: number; isWide: boolean }) {
  return (
    <>
      <Scale from={{ x: curve.from, y: curve.y }} to={{ x: curve.to, y: curve.y }} min={2} max={16} ticks={curve.ticks} line="object" />
      <Label at={{ x: crowd, y: curve.y }} anchor={isWide ? 'end' : 'start'} soft>
        {words.crowdShort}
      </Label>
      {[0, 60, CURVE_TOP].map((value) => (
        <Label key={value} at={{ x: curve.from, y: yOfWait(curve, value) }} dx={-8} anchor="end" soft bare>
          {value === CURVE_TOP ? measure(String(value), 's') : value}
        </Label>
      ))}
      <Label at={{ x: curve.from, y: curve.top }} dy={isWide ? -30 : -12} anchor="start">
        {words.curve}
      </Label>
    </>
  )
})

/** "+40" at the wall of a landing, for the people of a queue that is longer than the drawing. */
function Rest({ house, run, time }: { house: House; run: lift.Run; time: Time }) {
  const room = roomIn(house)
  const rest = useRead(time, (now) =>
    lift
      .queuesAt(run, lift.look(run, now))
      .map((count) => Math.max(0, count - room))
      .join(),
  )
  return rest.split(',').map(
    (count, floor) =>
      count !== '0' && (
        <Label key={floor} at={{ x: house.left, y: yOf(house, floor) }} dx={6} dy={-9} anchor="start" strong>
          {words.more(Number(count))}
        </Label>
      ),
  )
}

/** Where the average wait is written: at the left of its point, over the line, except where that would lie on the numbers of the scale or on the curve's name. */
function valueAt(curve: Curve, point: Point, perMinute: number, wait: number, next: number, px: number) {
  if (wait > CURVE_TOP) return perMinute > 8 ? ({ at: point, dx: -8, dy: -12, anchor: 'end' } as const) : ({ at: point, dx: 8, dy: -12, anchor: 'start' } as const)
  if (perMinute > 2) return { at: point, dx: -8, dy: -12, anchor: 'end' } as const
  const isSteep = (point.y - yOfWait(curve, next)) * px > 7
  return { at: point, dx: isSteep ? 14 : 8, dy: isSteep ? 10 : -16, anchor: 'start' } as const
}
