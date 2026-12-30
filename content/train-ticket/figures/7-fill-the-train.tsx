'use client'

import { memo, useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt, plural } from '@/kit/format'
import { dotsPath, type Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Cross, Mark, Tick } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import * as rail from '@/lib/rail'
import { trainTicketFigure7 as words } from '@/strings/en'
import { midOf, RouteLine, SCALE, widthOf, xOf, type Frame } from './berth-chart'

const MOST = 20
const CROWD = rail.makeCrowd()
const { you: YOU } = CROWD
const PEOPLE = CROWD.leaving.length + 1

interface Rows {
  frame: Frame
  height: number
  berths: readonly number[]
  seats: readonly [number, number]
  /** The line between the train and the people it leaves behind. */
  wall: number
  /** Whoever is dropped lies in the row of their last number. The longest queue is 16. */
  queue: { first: number; pitch: number; tall: number }
  /** Where the tick or the cross for you stands. */
  sign: number
}

const PLACES: Record<Layout['name'], Rows> = {
  narrow: {
    frame: { ...SCALE.narrow, route: 52, foot: 412, tall: 8 },
    height: 420,
    berths: [80, 94, 108, 122, 136, 190, 204, 218],
    seats: [156, 170],
    wall: 237,
    queue: { first: 254, pitch: 10, tall: 6 },
    sign: 349,
  },
  wide: {
    frame: { ...SCALE.wide, route: 60, foot: 480, tall: 10 },
    height: 488,
    berths: [94, 111, 128, 145, 162, 227, 244, 261],
    seats: [186, 203],
    wall: 283,
    queue: { first: 307, pitch: 11, tall: 7 },
    sign: 832,
  },
}
const LAYOUTS = ['narrow', 'wide'] as const

interface Setting {
  trip: rail.Trip
  quota: rail.Quota
  cancellations: number
  skip: boolean
}

/** What a setting comes to: asked of the library once, and kept for as long as the tickets are on their way. */
function fill(setting: Setting) {
  const run = rail.run(CROWD, setting)
  const { booked, waiting, charted, gotIn } = run
  const queue = rail.queueOf(waiting, setting.quota).filter((id) => charted.passengers[id]!.gone === 'DROPPED')
  const aboard = charted.passengers.flatMap(({ place }, id) => (place && id !== YOU ? [id] : []))
  /** Somebody who isn't on the drawing keeps the place they booked, so that they set out from there when they come back. */
  const heightOf = ({ berths, seats, queue: { first, pitch } }: Rows, id: number) => {
    const row = (number: number) => first + pitch * (number - 1)
    const { place, bookedAs } = charted.passengers[id]!
    if (place) return (place.on === 'berth' ? berths : seats)[place.index]!
    if (queue.includes(id)) return row(rail.standing(waiting, id).number!)
    if (bookedAs.place) return (bookedAs.place.on === 'berth' ? berths : seats)[bookedAs.place.index]!
    return row(bookedAs.number!)
  }
  return {
    ...setting,
    run,
    first: rail.standing(booked, YOU),
    last: rail.standing(waiting, YOU),
    end: rail.standing(charted, YOU),
    news: rail.runNews(run, YOU),
    all: booked.passengers.filter((p) => rail.statusOf(p) === 'WL').length,
    dropped: charted.passengers.filter(({ gone }) => gone === 'DROPPED').length,
    was: aboard.filter((id) => !gotIn.includes(id)),
    got: aboard.filter((id) => gotIn.includes(id)),
    queue: queue.filter((id) => id !== YOU),
    heights: Object.fromEntries(
      LAYOUTS.flatMap((name) => Array.from({ length: PEOPLE }, (_, id) => [`${name} ${id}`, heightOf(PLACES[name], id)])),
    ) as Record<string, number>,
  }
}

type State = ReturnType<typeof fill> & { touched: boolean }
type Action = { type: 'set'; to: Partial<Setting> } | { type: 'reset' }

const START: State = { ...fill({ trip: { from: 2, to: 3 }, quota: 'GN', cancellations: 12, skip: true }), touched: false }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  const { trip, quota, cancellations, skip } = { ...state, ...action.to }
  // A finger on its way from one station to the next asks for the same trip many times over.
  if (trip.from === state.trip.from && trip.to === state.trip.to && quota === state.quota && cancellations === state.cancellations && skip === state.skip) return state
  return { ...fill({ trip, quota, cancellations, skip }), touched: true }
}

/** The train, empty: a line for each berth and for each half of the shared one, and the line under them. */
const Train = memo(function Train({ rows: { frame, berths, seats, wall } }: { rows: Rows }) {
  const [start, end] = [xOf(frame, 0) - 5, xOf(frame, rail.LEGS) + 5]
  const line = (y: number) => `M${start} ${y}H${end}`
  return (
    <>
      <RouteLine frame={frame} />
      <path className="line-detail" d={[...berths, ...seats].map((y) => line(y + frame.tall / 2 + 3)).join('')} />
      <path className="line-context" d={line(wall)} />
    </>
  )
})

/** The four parts of the drawing. The one that you ended up in has its name in ink, as your stations do. */
const RowNames = memo(function RowNames({ rows: { frame, berths, seats, wall }, isNarrow, yours }: { rows: Rows; isNarrow: boolean; yours: string }) {
  const name = (text: string, y: number, dx = 0) => (
    <Label key={text} at={{ x: frame.names, y }} dx={dx} anchor="end" soft={text !== yours}>
      {text}
    </Label>
  )
  return (
    <>
      {name(words.quotas.GN, berths[2]!)}
      {name(words.shared, (seats[0] + seats[1]) / 2)}
      {name(words.quotas.PQ, berths[6]!)}
      {name(words.dropped, wall, isNarrow ? 4 : 0)}
    </>
  )
})

const sample = (way: string, isYou = false) => (
  <Mark width={24} height={10}>
    {isYou && <path className="live" stroke="none" d="M-11 -4H11V4H-11Z" />}
    <path className={way} d="M-11 -4H11V4H-11Z" />
  </Mark>
)
const KEY = [
  { mark: sample('', true), text: words.key.you },
  { mark: sample('line-context'), text: words.key.from },
  { mark: sample(''), text: words.key.got },
  { mark: sample('line-past'), text: words.key.dropped },
]

const LONGEST = { first: 6, last: 5, waiting: 23 }
const ROOM = [words.caption['held-up'](), words.caption.outranked(), words.caption['fell-dropped'](LONGEST)]

const ticketOf = ({ status, number }: rail.Standing) => words.status(status, number)
const people = (n: number) => plural(n, ...words.person)

export default function FillTheTrain() {
  const [state, dispatch] = useReducer(reduce, START)
  const { trip, quota, cancellations, skip, touched, run, first, last, end, news, all, dropped, was, got, queue, heights } = state
  const settled = useSettled(heights)
  const { passengers, berths } = run.charted
  const isAboard = end.place !== null
  const yours = !end.place ? words.dropped : end.place.on === 'seat' ? words.shared : words.quotas[berths[end.place.index]!]
  const [from, to] = [words.stations[trip.from]!, words.stations[trip.to]!]
  const verdict = words.verdict[end.status as 'CNF' | 'RAC' | 'DROPPED']
  const set = (change: Partial<Setting>) => dispatch({ type: 'set', to: change })

  return (
    <Figure
      number={7}
      title={words.title}
      caption={touched ? words.caption[news]({ first: first.number!, last: last.number!, waiting: all }) : words.start}
      captionRoom={ROOM}
      sayCaption
      say={touched ? words.set(from, to, people(cancellations)) : undefined}
      description={[
        words.drawing.train,
        words.drawing.asked(from, to, words.quotas[quota], ticketOf(first)),
        words.drawing.cancelled(people(cancellations)),
        `${verdict}.`,
        words.drawing.end(people(run.gotIn.length), people(dropped)),
      ].join(' ')}
      onReset={() => dispatch({ type: 'reset' })}
      keyItems={KEY}
      note={words.note}
      controls={
        <>
          <Slider label={words.controls.cancel} value={cancellations} min={0} max={MOST} ticks={4} onChange={(value) => set({ cancellations: value })} />
          <Choice
            label={words.controls.queue}
            options={(['GN', 'PQ'] as const).map((value) => ({ value, text: words.quotas[value] }))}
            value={quota}
            onChange={(value) => set({ quota: value })}
          />
          <Switch label={words.controls.skip} on={skip} onChange={(on) => set({ skip: on })} />
        </>
      }
      readouts={
        <>
          <Readout value={verdict} tone={isAboard ? 'pass' : 'fault'} room={words.verdict.RAC} />
          <Readout label={words.readouts.booking} value={ticketOf(first)} />
          <Readout label={words.readouts.last} value={ticketOf(last)} room={words.status('RAC', 7)} />
          <Readout label={words.readouts.got} value={words.got(run.gotIn.length, all)} />
        </>
      }
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={({ name }) => {
          const rows = PLACES[name]
          const { frame } = rows
          /** Many tickets as one path. There are up to sixty, and a slider redraws them at every step. */
          const tickets = (ids: readonly number[], tall = frame.tall) =>
            ids
              .map((id) => {
                const { trip: ride } = passengers[id]!
                const width = widthOf(frame, ride)
                return `M${midOf(frame, ride) - width / 2} ${fmt(settled[`${name} ${id}`]! - tall / 2)}h${width}v${tall}h${-width}z`
              })
              .join('')
          const own = tickets([YOU], isAboard ? undefined : rows.queue.tall)
          const bar = `M${xOf(frame, trip.from)} ${frame.route}H${xOf(frame, trip.to)}`
          return (
            <>
              <Train rows={rows} />
              <path className="line-live-edge" d={bar} />
              <path className="line-live" d={bar} />
              {/* The stations that you pass, again over the yellow. */}
              <path className="dots" d={dotsPath(words.stations.flatMap((_, at) => (at > trip.from && at < trip.to ? [{ x: xOf(frame, at), y: frame.route }] : [])))} />
              <path className="line-past" d={tickets(queue, rows.queue.tall)} />
              <path className="solid line-context" d={tickets(was)} />
              <path className="solid" d={tickets(got)} />
              <path className="live" stroke="none" d={own} />
              <path d={own} />
            </>
          )
        }}
        marks={({ name }) => {
          const rows = PLACES[name]
          const { frame } = rows
          const y = settled[`${name} ${YOU}`]!
          const stationAt = (x: number) => Math.round((x - frame.left) / frame.leg)
          const knob = { axis: 'x', kind: 'line', step: frame.leg, snap: true } as const
          return (
            <>
              {words.stations.map((station, i) => (
                <Label key={station} at={{ x: xOf(frame, i), y: frame.route }} dy={-28} soft={i < trip.from || i > trip.to}>
                  {station}
                </Label>
              ))}
              <RowNames rows={rows} isNarrow={name === 'narrow'} yours={yours} />
              {isAboard ? (
                <Tick key="in" at={{ x: rows.sign, y }} size={12} />
              ) : (
                <>
                  <Label at={{ x: frame.names, y }} anchor="end" strong>
                    {words.you}
                  </Label>
                  <Cross key="out" at={{ x: rows.sign, y }} size={12} />
                </>
              )}
              <Handle
                name={words.knobs.from}
                value={from}
                at={{ x: xOf(frame, trip.from), y: frame.route }}
                move={{ ...knob, from: xOf(frame, 0), to: xOf(frame, trip.to - 1) }}
                onMove={({ x }) => set({ trip: { from: stationAt(x), to: trip.to } })}
              />
              <Handle
                name={words.knobs.to}
                value={to}
                at={{ x: xOf(frame, trip.to), y: frame.route }}
                move={{ ...knob, from: xOf(frame, trip.from + 1), to: xOf(frame, rail.LEGS) }}
                onMove={({ x }) => set({ trip: { from: trip.from, to: stationAt(x) } })}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
