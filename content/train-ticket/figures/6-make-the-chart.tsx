'use client'

import { Fragment, memo, useLayoutEffect, useReducer, useRef } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, list } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Cross } from '@/kit/Mark'
import { tokenMs, useClock, useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Over, Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import * as rail from '@/lib/rail'
import { trainTicketFigure6 as words } from '@/strings/en'
import { Berth, midOf, RouteLine, SCALE, Ticket, widthOf, xOf, type Frame } from './berth-chart'

const YOU = 12
const { train: OPENING, leaving } = rail.MAKE_THE_CHART
const STEPS = rail.chartSteps(rail.MAKE_THE_CHART)
/** The step in which the quotas become one. From here on there is nothing between them. */
const POOLED = STEPS.findIndex(({ opened }) => opened.length > 0) + 1
/** The stretches it opens. They are empty from the start. */
const GAPS = STEPS[POOLED - 1]!.opened
/** Whoever keeps a berth from the first step to the last. Nothing happens to them, so they stand back. */
const isSettled = (id: number) => OPENING.passengers[id]!.place?.on === 'berth' && !leaving.includes(id)

interface Rows {
  frame: Frame
  height: number
  berths: readonly number[]
  seats: { at: readonly [number, number]; tall: number }
  /**
   * The berths of both quotas lie above both queues, so that everybody who gets a place goes up. That takes three lines
   * between the quotas, and the second of them is what keeps you from berth 4.
   */
  walls: readonly { quota: rail.Quota; y: number; isQueue?: boolean }[]
  queues: Record<rail.Quota, readonly number[]>
}

const PLACES: Record<Layout['name'], Rows> = {
  narrow: {
    frame: { ...SCALE.narrow, route: 36, foot: 468, tall: 22 },
    height: 474,
    berths: [57, 91, 125, 227, 261],
    seats: { at: [157, 177], tall: 17 },
    walls: [{ quota: 'PQ', y: 206 }, { quota: 'GN', y: 290, isQueue: true }, { quota: 'PQ', y: 431, isQueue: true }],
    queues: { GN: [311, 336, 361, 386, 411], PQ: [452] },
  },
  wide: {
    frame: { ...SCALE.wide, route: 37, foot: 525, tall: 24 },
    height: 531,
    berths: [62, 98, 134, 254, 290],
    seats: { at: [170, 195], tall: 22 },
    walls: [{ quota: 'PQ', y: 229 }, { quota: 'GN', y: 324, isQueue: true }, { quota: 'PQ', y: 482, isQueue: true }],
    queues: { GN: [349, 376, 403, 430, 457], PQ: [508] },
  },
}
const LAYOUTS = ['narrow', 'wide'] as const

/** Where everybody is in every shot, in both drawings. Whoever has gone keeps the row they had, so that nothing glides for them. */
const HEIGHTS = (() => {
  let last: Record<string, number> = {}
  return STEPS.map(({ shots }, i) =>
    shots.map(({ train, queue }) => {
      const rows = LAYOUTS.flatMap((name) =>
        train.passengers.map(({ place, quota }, id) => {
          const { berths, seats, queues } = PLACES[name]
          const { number } = rail.standing(queue, id)
          const y = place ? (place.on === 'berth' ? berths : seats.at)[place.index] : number && queues[quota][number - 1]
          return [`${name} ${id}`, y || last[`${name} ${id}`]!]
        }),
      )
      return (last = { ...Object.fromEntries(rows), wall: i + 1 < POOLED ? 1 : 0 })
    }),
  )
})()

/** The one person who gives up a berth, and which. */
const LEFT = leaving.flatMap((passenger) => {
  const { place } = OPENING.passengers[passenger]!
  return place ? [{ passenger, place }] : []
})

interface State {
  step: number
  /** The shot of the step on show. */
  at: number
  /** The last action went on a step. Only then is what it changed yellow. */
  isOn: boolean
}
type Action = { type: 'step'; to: number } | { type: 'show'; at: number } | { type: 'reset' }

const START: State = { step: 1, at: 0, isOn: false }
const lastOf = (step: number) => STEPS[step - 1]!.shots.length - 1

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'show': {
      const at = Math.min(action.at, lastOf(state.step))
      return at === state.at ? state : { ...state, at }
    }
    case 'step': {
      const isOn = action.to > state.step
      return { step: action.to, at: isOn ? 0 : lastOf(action.to), isOn }
    }
  }
}

/** What never moves, under everything. */
const Bunks = memo(function Bunks({ rows: { frame, berths, seats } }: { rows: Rows }) {
  return (
    <>
      <RouteLine frame={frame} />
      {berths.map((y) => (
        <Berth key={y} frame={frame} y={y} />
      ))}
      <Berth frame={frame} y={(seats.at[0] + seats.at[1]) / 2} tall={seats.at[1] - seats.at[0] + seats.tall} />
    </>
  )
})

/** The names of the stations and of the rows. Those of the quotas go soft once there is one pool. */
const RowNames = memo(function RowNames({ rows, isPooled }: { rows: Rows; isPooled: boolean }) {
  const { frame, berths, seats, queues, walls } = rows
  const name = (text: string, y: number) => (
    <Label key={`${text} ${y}`} at={{ x: frame.names, y }} anchor="end" soft>
      {text}
    </Label>
  )
  return (
    <>
      {words.stations.map((station, i) => (
        <Label key={station} at={{ x: xOf(frame, i), y: frame.route }} dy={-19}>
          {station}
        </Label>
      ))}
      {/* The berths of a quota have its name beside them, and its queue has it on the line that starts it. */}
      {[{ quota: 'GN' as const, y: frame.route, isQueue: false }, ...walls].map(({ quota, y, isQueue }) => (
        <Label key={y} at={{ x: isQueue ? xOf(frame, 0) : frame.names, y }} anchor={isQueue ? 'start' : 'end'} soft={isPooled} strong>
          {isQueue ? words.queue(words.quotas[quota]) : words.quotas[quota]}
        </Label>
      ))}
      {berths.map((y, i) => name(words.berth(i + 1), y))}
      {name(words.shared, (seats.at[0] + seats.at[1]) / 2)}
      {Object.values(queues).map((queue) => queue.map((y, i) => name(words.status('WL', i + 1), y)))}
    </>
  )
})

const ticketOf = ({ status, number }: rail.Standing) => words.status(status, number)

/** The drawing in words. */
function describe({ train }: rail.Shot, step: number) {
  const { drawing, rows, names, stations } = words
  const along = (say: (from: string, to: string) => string, { from, to }: rail.Trip) => say(stations[from]!, stations[to]!)
  const holder = (id: number) => {
    const now = rail.standing(train, id)
    const name = now.status === 'RAC' ? rows.withSeat(names[id]!, ticketOf(now)) : names[id]!
    return along((from, to) => drawing.holds(name, from, to), train.passengers[id]!.trip)
  }
  const on = (row: string, place: rail.Place) =>
    drawing.row(row, rail.rowOf(train, place).map(({ trip, passenger }) => (passenger === null ? along(drawing.empty, trip) : holder(passenger))).join(', '))
  const waiting = (['GN', 'PQ'] as const).flatMap((quota) =>
    rail.queueOf(train, quota).map((id, i) => drawing.row(rows.inQueue(words.queue(words.quotas[quota]), words.status('WL', i + 1)), holder(id))),
  )
  const dropped = train.passengers.flatMap(({ gone }, id) => (gone === 'DROPPED' ? [names[id]!] : []))
  return [
    drawing.line,
    step < POOLED ? rows.apart : rows.together,
    ...train.berths.map((_, index) => on(words.berth(index + 1), { on: 'berth', index })),
    ...PLACES.wide.seats.at.map((_, index) => on(words.shared, { on: 'seat', index })),
    ...waiting,
    ...(dropped.length ? [rows.dropped(list(dropped))] : []),
  ].join(' ')
}

export default function MakeTheChart() {
  const figure = useRef<HTMLElement>(null)
  const shotLength = useRef(1)
  const [{ step, at, isOn }, dispatch] = useReducer(reduce, START)
  const clock = useClock(
    figure,
    (elapsed) => dispatch({ type: 'show', at: Math.floor(elapsed / shotLength.current) }),
    () => dispatch({ type: 'show', at: Infinity }),
  )
  // Before the page is painted, so that with reduced motion nothing but the end is ever seen.
  useLayoutEffect(() => {
    if (!isOn || lastOf(step) === 0) return clock.stop()
    // A shot is as long as its glide, or the longest step wouldn't be over before Play goes on.
    shotLength.current = tokenMs('--t-move') || 1
    clock.start(shotLength.current * lastOf(step))
  }, [step, isOn, clock])

  const { shots, opened } = STEPS[step - 1]!
  const shot = shots[at]!
  const { passengers } = shot.train
  const settled = useSettled(HEIGHTS[step - 1]![at]!)
  const heightIn = (name: Layout['name'], id: number) => settled[`${name} ${id}`]!
  const now = rail.seen(shot, YOU)
  const isLive = (id: number) => isOn && shot.placed.includes(id)
  /** Dashed, in the row they had: whoever has just given up waiting, and whoever is dropped. */
  const isPast = (id: number) => passengers[id]!.gone !== null && rail.standing(shot.queue, id).status === 'WL'
  const isHere = (id: number) => passengers[id]!.gone === null || isPast(id)
  const tallOf = (rows: Rows, id: number) => (passengers[id]!.place?.on === 'seat' ? rows.seats.tall : undefined)

  return (
    <Figure
      ref={figure}
      number={6}
      title={words.title}
      caption={words.captions[step - 1]!}
      captionRoom={words.captions.slice(-2)}
      sayCaption
      hold={at < lastOf(step)}
      description={describe(shots.at(-1)!, step)}
      onReset={() => dispatch({ type: 'reset' })}
      note={words.note}
      controls={<Stepper count={STEPS.length} step={step} onStep={(to) => dispatch({ type: 'step', to })} />}
      readouts={
        <>
          <Readout value={words.verdict[now.status as 'WL' | 'CNF']} tone={now.status === 'CNF' ? 'pass' : undefined} room={words.verdict.WL} />
          <Readout label={words.readouts.booking} value={ticketOf(passengers[YOU]!.bookedAs)} />
          <Readout label={words.readouts.current} value={ticketOf(now)} room={ticketOf(passengers[YOU]!.bookedAs)} />
        </>
      }
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={({ name }) => {
          const rows = PLACES[name]
          const { frame, berths, walls } = rows
          const end = xOf(frame, rail.LEGS) + 5
          return (
            <>
              <Bunks rows={rows} />
              {/* The line between two quotas runs out along the route when they become one, and leaves its trace. */}
              {walls.map(({ y, isQueue }) => {
                const start = xOf(frame, 0) - (isQueue ? 0 : 5)
                return (
                  <Fragment key={y}>
                    {step >= POOLED && <path className="line-past" d={`M${start} ${y}H${end}`} />}
                    {settled.wall! > 0 && <path className="line-detail" d={`M${fmt(end - (end - start) * settled.wall!)} ${y}H${end}`} />}
                  </Fragment>
                )
              })}
              {opened.map(({ berth, stretch }) => {
                const [x, width] = [midOf(frame, stretch) - widthOf(frame, stretch) / 2, widthOf(frame, stretch)]
                const plate = { x, y: berths[berth]! - frame.tall / 2, width, height: frame.tall }
                return isOn && <Fragment key={berth}><rect className="live" stroke="none" {...plate} /><rect {...plate} /></Fragment>
              })}
              {rail.traces(shot.queue, LEFT.filter(({ passenger }) => passengers[passenger]!.gone)).map(({ passenger, place, stretch }) => (
                <Ticket key={passenger} frame={frame} trip={stretch} y={berths[place.index]!} way="past" />
              ))}
              {passengers.map(({ trip }, id) =>
                isHere(id) && !isLive(id) ? (
                  <Ticket key={id} frame={frame} trip={trip} y={heightIn(name, id)} tall={tallOf(rows, id)} way={isPast(id) ? 'past' : isSettled(id) ? 'context' : 'subject'} you={id === YOU} />
                ) : null,
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const rows = PLACES[name]
          const { frame, berths } = rows
          return (
            <>
              <RowNames rows={rows} isPooled={step >= POOLED} />
              {step <= POOLED &&
                GAPS.map(({ berth, stretch }) => (
                  <Label key={berth} at={{ x: midOf(frame, stretch), y: berths[berth]! }} bare soft={step < POOLED} className={step === POOLED && isOn ? 'on-signal' : ''}>
                    {step < POOLED ? words.empty : words.open}
                  </Label>
                ))}
              {rail.traces(shot.queue, LEFT.filter(({ passenger }) => passengers[passenger]!.gone)).map(({ passenger, place, stretch }) => (
                <Label key={`left ${passenger}`} at={{ x: midOf(frame, stretch), y: berths[place.index]! }} soft>
                  {words.names[passenger]}
                </Label>
              ))}
              {/* A name is one element all the way from the queue to the berth, and whoever goes up is drawn over the others. */}
              {passengers.map(({ trip, place }, id) => {
                if (!isHere(id)) return null
                const y = heightIn(name, id)
                const onTop = shot.lift === id && isOn ? 'on-top' : ''
                return (
                  <Fragment key={id}>
                    {isLive(id) && (
                      <Over className={onTop}>
                        <Ticket frame={frame} trip={trip} y={y} tall={tallOf(rows, id)} way="live" you={id === YOU} />
                      </Over>
                    )}
                    <Label
                      at={{ x: midOf(frame, trip), y }}
                      bare={!isPast(id)}
                      soft={isPast(id)}
                      strong={id === YOU}
                      className={isLive(id) ? `on-signal ${onTop}` : ''}
                    >
                      {place?.on === 'seat' ? words.onSeat(words.names[id]!, ticketOf(rail.seen(shot, id))) : words.names[id]}
                    </Label>
                    {passengers[id]!.gone === 'DROPPED' && <Cross at={{ x: xOf(frame, trip.to), y }} dx={-14} />}
                  </Fragment>
                )
              })}
            </>
          )
        }}
      />
    </Figure>
  )
}
