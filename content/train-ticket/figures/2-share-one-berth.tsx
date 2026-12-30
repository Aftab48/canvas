'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { plural } from '@/kit/format'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Cross } from '@/kit/Mark'
import { moveTo } from '@/kit/objects/ways'
import { Readout } from '@/kit/Readout'
import { Over, Stage } from '@/kit/Stage'
import * as rail from '@/lib/rail'
import { trainTicketFigure2 as words } from '@/strings/en'
import { Berth, midOf, RouteLine, SCALE, Ticket, ticketPath, widthOf } from './berth-chart'
import { isUnderName, NamedTicket } from './named-ticket'
import { BerthNames, rowInWords, StationNames } from './names'
import { Stretch, TripLine } from './stretch'

/** A berth, or null for the place where a ticket waits. */
type To = number | null

interface State {
  /** Which berth each of the six has. */
  on: rail.Shares
  /** Whoever changed their place last. */
  last: number | null
  /** The last move, if it didn't land. */
  refused: { id: number; berth: number } | null
  /** While a finger is down: whose ticket it has, and what it is over. */
  held: { id: number; to: To } | null
  /** Whoever was touched last lies on top. */
  top: number | null
}

type Action = { type: 'hold' | 'drop'; id: number; to: To } | { type: 'reset' }

const { trips } = rail.SHARE_ONE_BERTH
const START: State = { on: trips.map(() => null), last: null, refused: null, held: null, top: null }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  const { id, to } = action
  if (action.type === 'hold') {
    // Most moves of a finger stay over the same row.
    if (state.held?.id === id && state.held.to === to) return state
    return { ...state, refused: null, held: { id, to }, top: id }
  }
  const rest = { ...state, refused: null, held: null, top: id }
  if (to === state.on[id]) return rest
  if (to !== null && !rail.hasRoom(state.on, id, to)) return { ...rest, refused: { id, berth: to } }
  return { ...rest, on: state.on.map((berth, other) => (other === id ? to : berth)), last: id }
}

/** `rows` are where the tickets wait, two to a row, and `sign` is where a cross stands beside a berth. */
const PLACES = {
  narrow: { frame: { ...SCALE.narrow, route: 40, foot: 329, tall: 30 }, height: 340, berths: [72, 126], rows: [206, 260, 314], sign: 349 },
  wide: { frame: { ...SCALE.wide, route: 44, foot: 364, tall: 30 }, height: 382, berths: [77, 141], rows: [221, 285, 349], sign: 832 },
} as const
type Places = (typeof PLACES)[keyof typeof PLACES]

/** The pairs put Asha beside Manju, the way that gets stuck. */
const ROW_OF = [0, 1, 2, 1, 0, 2]
/** Tab goes through them as they lie on the page: row by row, from the left. */
const AS_READ = trips.map((_, id) => id).sort((a, b) => ROW_OF[a]! - ROW_OF[b]! || trips[a]!.from - trips[b]!.from)

const homeOf = ({ rows }: Places, id: number) => rows[ROW_OF[id]!]!
const heightOf = (places: Places, id: number, to: To) => (to === null ? homeOf(places, id) : places.berths[to]!)

/** What a ticket is over, at this height: the nearer berth for as long as it touches one, and else nothing. */
function under({ berths, frame: { tall } }: Places, y: number): To {
  if (y > berths[1] + tall) return null
  return y < (berths[0] + berths[1]) / 2 ? 0 : 1
}

const KEYS: Record<string, Parameters<typeof rail.climb>[2]> = { ArrowUp: 'up', ArrowRight: 'up', ArrowDown: 'down', ArrowLeft: 'down', Home: 'first', End: 'last' }
const FAR = { up: 'last', down: 'first', first: 'first', last: 'last' } as const

const stationsOf = ({ from, to }: rail.Trip) => [words.stations[from]!, words.stations[to]!] as const
const tripOf = (id: number) => words.trip(...stationsOf(trips[id]!))

/** The drawing in words: each berth from end to end, and then whoever waits. */
function describe(on: rail.Shares) {
  const seated = on.flatMap((berth, id) => (berth === null ? [] : [id]))
  const waiting = on.flatMap((berth, id) => (berth === null ? [{ trip: trips[id]!, name: words.names[id]! }] : []))
  return [
    words.line,
    ...PLACES.wide.berths.map((_, index) =>
      rowInWords(
        words,
        words.berth(index + 1),
        rail
          .rowOf(rail.share(on), { on: 'berth', index })
          .map(({ trip, passenger }) => ({ trip, name: passenger === null ? null : words.names[seated[passenger]!]! })),
      ),
    ),
    rowInWords(words, words.waiting, waiting),
  ].join(' ')
}

const told = (id: number, berth: number) => {
  const [from, to] = stationsOf(trips[id]!)
  return { name: words.names[id]!, berth: berth + 1, from, to }
}
const RUKHSAR = 2
/** The first at 370 px takes a line more than the second, and from 371 to 375 px the other way round. */
const LONGEST = [words.caption.start(), words.caption.placed(told(RUKHSAR, 1))]

export default function ShareOneBerth() {
  const [{ on, last, refused, held, top }, dispatch] = useReducer(reduce, START)
  const isOver = held !== null && held.to !== null
  const fits = isOver && rail.hasRoom(on, held.id, held.to!)
  // Over a berth with no room a ticket is refused before the finger lets go.
  const clash = isOver && !fits ? { id: held.id, berth: held.to! } : refused
  const news = rail.shareNews(on, last, clash !== null)
  // The one who is left, where the caption speaks of them, or whoever the last move was about.
  const about = news === 'full' || news === 'five' ? on.indexOf(null) : (clash?.id ?? last ?? 0)
  const { people, berths } = rail.seated(on)

  return (
    <Figure
      number={2}
      title={words.title}
      caption={words.caption[news](told(about, clash?.berth ?? on[about] ?? 0))}
      captionRoom={LONGEST}
      sayCaption
      description={describe(on)}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <Readout
          value={people ? words.on(plural(people, ...words.people), berths) : words.nobody}
          tone={people === 5 ? 'pass' : undefined}
          room={words.on(plural(5, ...words.people), 2)}
        />
      }
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={({ name }) => {
          const places = PLACES[name]
          const { frame } = places
          return (
            <>
              <RouteLine frame={frame} />
              {places.berths.map((y) => (
                <Berth key={y} frame={frame} y={y} />
              ))}
              {/* Under every ticket that waits is the place it goes home to. */}
              {trips.map((trip, id) => (
                <Ticket key={id} frame={frame} trip={trip} y={homeOf(places, id)} way="past" />
              ))}
              {fits && (
                <>
                  <TripLine frame={frame} trip={trips[held.id]!} />
                  <Stretch frame={frame} trip={trips[held.id]!} y={places.berths[held.to!]!} />
                </>
              )}
            </>
          )
        }}
        marks={({ name }) => {
          const places = PLACES[name]
          const { frame } = places
          const inTheWay = clash ? rail.inTheWay(on, clash.id, clash.berth) : []
          const clashY = clash && places.berths[clash.berth]!
          return (
            <>
              <StationNames frame={frame} stations={words.stations} dy={-19} />
              <BerthNames frame={frame} berths={places.berths} berth={words.berth} />
              {AS_READ.map((id) => {
                const trip = trips[id]!
                const isHeld = held?.id === id
                const x = midOf(frame, trip)
                const stops = rail.PLACES_UP.map((to) => ({ x, y: heightOf(places, id, to) }))
                const place = on[id]!
                return (
                  <Handle
                    key={id}
                    name={words.names[id]!}
                    value={words.standing(place === null ? words.waiting : words.berth(place + 1), tripOf(id))}
                    at={{ x, y: heightOf(places, id, place) }}
                    move={{ kind: 'stops', stops, up: 'next' }}
                    look={{ width: widthOf(frame, trip), height: frame.tall, units: true, square: true }}
                    order={id === top ? 1 : undefined}
                    onMove={(_, { phase, by, stop, loose }) =>
                      dispatch({ type: phase === 'end' ? 'drop' : 'hold', id, to: by === 'key' ? rail.PLACES_UP[stop]! : under(places, loose.y) })
                    }
                    onKey={({ key, shiftKey }) => {
                      const way = KEYS[key]
                      if (!way) return undefined
                      const next = rail.climb(on, id, shiftKey ? FAR[way] : way)
                      if (!next) return null
                      if (next.refused === null) return { x, y: heightOf(places, id, next.to) }
                      dispatch({ type: 'drop', id, to: next.refused })
                      return null
                    }}
                  >
                    <NamedTicket
                      frame={frame}
                      trip={trip}
                      name={words.names[id]!}
                      way="live"
                      held={isHeld}
                      taken={isHeld ? inTheWay.map(({ stretch }) => stretch) : undefined}
                    />
                  </Handle>
                )
              })}
              {/* Over whoever has the berth, and under the ticket that the finger holds, which shows the same stretches itself. */}
              {clash && (
                <>
                  <Over>
                    {inTheWay.map(({ passenger, stretch }) => (
                      <path key={passenger} className="solid" transform={moveTo(midOf(frame, stretch), clashY!)} d={ticketPath(widthOf(frame, stretch), frame.tall)} />
                    ))}
                    <Hatch name="clash">
                      {inTheWay.map(({ passenger, stretch }) => (
                        <path key={passenger} transform={moveTo(midOf(frame, stretch), clashY!)} d={ticketPath(widthOf(frame, stretch), frame.tall)} />
                      ))}
                    </Hatch>
                  </Over>
                  {/* The names that the hatching covers. */}
                  {inTheWay
                    .filter(({ passenger, stretch }) => isUnderName(trips[passenger]!, stretch))
                    .map(({ passenger }) => (
                      <Label key={passenger} at={{ x: midOf(frame, trips[passenger]!), y: clashY! }}>
                        {words.names[passenger]}
                      </Label>
                    ))}
                  <Cross at={{ x: places.sign, y: clashY! }} />
                </>
              )}
            </>
          )
        }}
      />
    </Figure>
  )
}
