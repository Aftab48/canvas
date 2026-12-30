'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross, Tick } from '@/kit/Mark'
import { moveTo } from '@/kit/objects/ways'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import * as rail from '@/lib/rail'
import { trainTicketFigure3 as words } from '@/strings/en'
import { Berth, midOf, RouteLine, SCALE, Ticket, ticketPath, widthOf, xOf } from './berth-chart'
import { NamedTicket } from './named-ticket'
import { BerthNames, rowInWords, StationNames } from './names'
import { Stretch, TripLine } from './stretch'

const { train, trip: WHOLE_WAY } = rail.WHOLE_WAY
/** The reader books last. */
const YOU = train.passengers.length

interface State {
  trip: rail.Trip
  /** The berth your ticket lies on. Null while it waits, and while a finger still has an end of your trip. */
  liesOn: number | null
  /** False at rest, when only the two knobs are yellow. */
  touched: boolean
}

type Action = { type: 'move'; end: keyof rail.Trip; station: number; isLetGo: boolean } | { type: 'reset' }

const START: State = { trip: WHOLE_WAY, liesOn: null, touched: false }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  const { end, station, isLetGo } = action
  // Most moves of a finger stay at the same station.
  const isSame = state.trip[end] === station
  if (isSame && !isLetGo) return state
  const trip = isSame ? state.trip : { ...state.trip, [end]: station }
  const berth = rail.why(train, trip).berth?.index ?? null
  // Under a finger the berth lights up, and the ticket goes there when the finger lets go.
  const liesOn = isLetGo || berth === state.liesOn ? berth : null
  return isSame && liesOn === state.liesOn ? state : { trip, liesOn, touched: true }
}

/** `queue` is the row where you wait, and `sign` where the tick or the cross stands beside each berth. */
const PLACES = {
  narrow: { frame: { ...SCALE.narrow, route: 53, foot: 285, tall: 30 }, height: 300, berths: [97, 146, 195], queue: 268, sign: 349 },
  wide: { frame: { ...SCALE.wide, route: 60, foot: 324, tall: 30 }, height: 335, berths: [107, 169, 231], queue: 306, sign: 832 },
} as const

const stationsOf = ({ from, to }: rail.Trip) => [words.stations[from]!, words.stations[to]!] as const
const berthAt = (index: number): rail.Place => ({ on: 'berth', index })

/** The drawing in words: each berth from end to end, and then the queue. */
function describe(after: rail.Train) {
  const named = (id: number) => ({ trip: after.passengers[id]!.trip, name: words.names[id]! })
  const queue = rail.queueOf(after, 'GN')
  return [
    words.drawing.line,
    ...train.berths.map((_, i) =>
      rowInWords(
        words,
        words.berth(i + 1),
        rail.rowOf(after, berthAt(i)).map(({ trip, passenger }) => (passenger === null ? { trip, name: null } : named(passenger))),
      ),
    ),
    ...queue.map((id, i) => rowInWords(words, words.status('WL', i + 1), [named(id)])),
    ...(queue.length ? [] : [words.drawing.noQueue]),
  ].join(' ')
}

const captionOf = (trip: rail.Trip) => {
  const { reason, berth } = rail.why(train, trip)
  const [from, to] = stationsOf(trip)
  // No leg of this train is ever sold out, so there are only these two.
  return words.caption[reason === 'free' ? 'free' : 'split']({ berth: berth ? berth.index + 1 : 0, from, to })
}
const LONGEST = [captionOf(WHOLE_WAY)]
/** The widest trip that can stand after its label. */
const WIDEST = words.trip(...stationsOf({ from: 0, to: 3 }))

export default function FindOneBerthAllTheWay() {
  const [{ trip, liesOn, touched }, dispatch] = useReducer(reduce, START)
  const { berth, fullLegs } = rail.why(train, trip)
  const after = rail.book(train, { trip })
  const status = rail.standing(after, YOU).status as 'CNF' | 'WL'
  const legs = trip.to - trip.from

  return (
    <Figure
      number={3}
      title={words.title}
      caption={captionOf(trip)}
      captionRoom={LONGEST}
      sayCaption
      description={describe(after)}
      onReset={() => dispatch({ type: 'reset' })}
      note={words.note}
      readouts={
        <>
          <Readout value={words.verdict[status]} tone={status === 'CNF' ? 'pass' : undefined} room={words.verdict.WL} />
          <Readout label={words.readouts.trip} value={words.trip(...stationsOf(trip))} room={WIDEST} />
          <Readout label={words.readouts.empty} value={words.of(legs - fullLegs.length, legs)} />
        </>
      }
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={({ name }) => {
          const { frame, berths } = PLACES[name]
          return (
            <>
              <RouteLine frame={frame} />
              {touched && <TripLine frame={frame} trip={trip} />}
              {berths.map((y) => (
                <Berth key={y} frame={frame} y={y} />
              ))}
              {train.passengers.map((passenger, id) => (
                <Ticket key={id} frame={frame} trip={passenger.trip} y={berths[passenger.place!.index]!} />
              ))}
              {berth && berth.index !== liesOn && <Stretch frame={frame} trip={trip} y={berths[berth.index]!} />}
              {!berth && (
                <Hatch name="in-the-way">
                  {berths.flatMap((y, index) =>
                    rail
                      .clashes(trip, train.passengers.map(({ place, trip: own }) => (place!.index === index ? own : null)))
                      .map(({ passenger, stretch }) => (
                        <path
                          key={passenger}
                          transform={moveTo(midOf(frame, stretch), y)}
                          d={ticketPath(widthOf(frame, stretch), frame.tall)}
                        />
                      )),
                  )}
                </Hatch>
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const { frame, berths, queue, sign } = PLACES[name]
          const knob = (end: keyof rail.Trip, from: number, to: number) => (
            <Handle
              name={words.ends[end]}
              value={words.stations[trip[end]]!}
              at={{ x: xOf(frame, trip[end]), y: frame.route }}
              move={{ kind: 'line', axis: 'x', step: frame.leg, from: xOf(frame, from), to: xOf(frame, to), snap: true }}
              onMove={({ x }, { phase, by }) => {
                const move = () => dispatch({ type: 'move', end, station: Math.round((x - frame.left) / frame.leg), isLetGo: phase === 'end' })
                // The kit draws a key's move at once, and here the reader should see the ticket go up after a key as well.
                if (by === 'key') queueMicrotask(move)
                else move()
              }}
            />
          )
          return (
            <>
              <StationNames frame={frame} stations={words.stations} dy={-28} trip={trip} />
              <BerthNames frame={frame} berths={berths} berth={words.berth} />
              <Label at={{ x: frame.names, y: queue }} anchor="end" soft>
                {words.status('WL', 1)}
              </Label>
              {train.passengers.map((passenger, id) => (
                <Label key={id} at={{ x: midOf(frame, passenger.trip), y: berths[passenger.place!.index]! }}>
                  {words.names[id]}
                </Label>
              ))}
              {berths.map((y, index) => {
                const at = { x: sign, y }
                return rail.fits(train, berthAt(index), trip) ? <Tick key={y} at={at} /> : <Cross key={y} at={at} />
              })}
              {/* One strip that starts where the route does, so that whatever your trip becomes, all it ever does is go up or
                  down. The kit sees to that, over every name that it passes. */}
              <Label at={{ x: frame.left, y: liesOn === null ? queue : berths[liesOn]! }} anchor="start" bare className="on-top">
                <span style={vars({ display: 'block', marginInlineStart: `calc(${fmt(midOf(frame, trip) - widthOf(frame, trip) / 2 - frame.left)} / var(--stage-width) * 100cqi)` })}>
                  <NamedTicket frame={frame} trip={trip} name={words.names[YOU]!} way={touched ? 'live' : 'subject'} you />
                </span>
              </Label>
              {knob('from', 0, trip.to - 1)}
              {knob('to', trip.from + 1, rail.LEGS)}
            </>
          )
        }}
      />
    </Figure>
  )
}
