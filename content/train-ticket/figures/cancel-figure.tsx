import { Fragment, memo, useMemo, useState, type Dispatch, type MouseEvent, type ReactNode } from 'react'
import { Figure } from '@/kit/Figure'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Over, Spot, Stage } from '@/kit/Stage'
import * as rail from '@/lib/rail'
import type { trainTicketFigure1 } from '@/strings/en'
import { Berth, midOf, RouteLine, Ticket, ticketPath, widthOf, xOf, type Frame } from './berth-chart'
import { isMoving, toldBy, useCancelling, type cancelling } from './cancelling'

// Figures 1, 4 and 5 are this figure with another train: cancel anybody who has a whole berth, and see who moves up.

/** Where a figure has its rows: the middle of each. */
export interface Rows {
  frame: Frame
  height: number
  berths: readonly number[]
  /** The two halves of a shared berth, whose tickets are lower. */
  seats?: { at: readonly number[]; tall: number }
  /** The rows of each queue, first in line first. The row is the number. */
  queues: Partial<Record<rail.Quota, readonly number[]>>
  /** The line between two quotas. The first has its name beside the route line and the second beside this one, and again over its queue. */
  divider?: number
  /** Where the line that says what to do stands until somebody has done it. */
  hint: number
}

/** What a caption is told: what the news has in it, and the name of the quota whose berth came free. */
type Told = Parameters<typeof trainTicketFigure1.caption.up>[0] & { quota: string }
/** The words of a figure: those of figure 1, with captions of its own. */
type Words<Key extends string> = Omit<typeof trainTicketFigure1, 'caption' | 'drawing'> & {
  caption: Record<Key, (news: Told) => string>
  drawing: typeof trainTicketFigure1.drawing & {
    /** For a figure with a shared berth: how a row of the description begins, and what it says when nobody has a seat. */
    sharing?: (status: string) => string
    noSharing?: string
    /** For a figure with two queues, where "WL 1" alone would be either. */
    ofQuota?: (row: string, quota: string) => string
  }
}

interface Props<Key extends string> {
  number: number
  words: Words<Key>
  /** The reader. */
  you: number
  /** Made once, at the top of the figure's file. */
  cancellations: ReturnType<typeof cancelling<rail.News<Key>>>
  places: Record<Layout['name'], Rows>
  captionRoom: readonly string[]
}

const LAYOUTS = ['narrow', 'wide'] as const
const berthAt = (index: number): rail.Place => ({ on: 'berth', index })

/**
 * The height of somebody's row in a shot. Whoever has cancelled keeps the one they had. Without it the record that settles
 * would be another one at every tap, and the figure would be drawn for the length of a glide in which nobody moves.
 */
function heightOf({ berths, seats, queues }: Rows, shot: rail.Shot, left: readonly rail.Leaver[], id: number) {
  const passenger = shot.train.passengers[id]!
  const place = passenger.place ?? left.find((leaver) => leaver.passenger === id)?.place
  if (place) return (place.on === 'berth' ? berths : seats!.at)[place.index]!
  return queues[passenger.quota]![rail.seen(shot, id).number! - 1]!
}

/** Everybody's height in both drawings, settling from shot to shot. */
function useHeights(places: Props<string>['places'], shot: rail.Shot, left: readonly rail.Leaver[]) {
  const heights = useMemo(
    () => Object.fromEntries(LAYOUTS.flatMap((name) => shot.train.passengers.map((_, id) => [`${name} ${id}`, heightOf(places[name], shot, left, id)]))) as Record<string, number>,
    [places, shot, left],
  )
  const settled = useSettled(heights)
  return (name: Layout['name'], id: number) => settled[`${name} ${id}`]!
}

/** What never moves, under everything. */
const Bunks = memo(function Bunks({ rows: { frame, berths, seats, divider } }: { rows: Rows }) {
  return (
    <>
      <RouteLine frame={frame} />
      {divider && <path className="line-detail" d={`M${xOf(frame, 0) - 5} ${divider}H${xOf(frame, rail.LEGS) + 5}`} />}
      {berths.map((y) => (
        <Berth key={y} frame={frame} y={y} />
      ))}
      {seats && <Berth frame={frame} y={(seats.at[0]! + seats.at[1]!) / 2} tall={seats.at[1]! - seats.at[0]! + seats.tall} />}
    </>
  )
})

/** The names of the stations and of the rows, which don't move either. */
const RowNames = memo(function RowNames({ rows, words }: { rows: Rows; words: Words<string> }) {
  const { frame, berths, seats, queues, divider, hint } = rows
  // Both queues of a figure with two quotas have a WL 1, so each has its quota's name over it, level with the hint.
  const over = queues.GN![0]! - hint
  const name = (text: string, y: number, isQuota = false) => (
    // "General" in its heavier weight is 2 px too long for the room on a phone 330 px wide.
    <Label key={`${text} ${y}`} at={{ x: frame.names, y }} dx={isQuota ? 2 : 0} anchor="end" soft={!isQuota} strong={isQuota}>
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
      {divider && [
        name(words.quotas.GN, frame.route, true),
        name(words.quotas.PQ, divider, true),
        ...(Object.keys(queues) as rail.Quota[]).map((quota) => name(words.quotas[quota], queues[quota]![0]! - over, true)),
      ]}
      {berths.map((y, i) => name(words.berth(i + 1), y))}
      {seats && name(words.shared, (seats.at[0]! + seats.at[1]!) / 2)}
      {Object.values(queues).map((queue) => queue.map((y, i) => name(words.status('WL', i + 1), y)))}
    </>
  )
})

interface PressProps {
  frame: Frame
  trip: rail.Trip
  y: number
  id: number
  name: string
  /** They cancelled last. Their button stays, so that a reader with a keyboard doesn't lose their place, and does nothing. */
  gone?: boolean
  dispatch: Dispatch<{ type: 'cancel'; id: number }>
}

/** The button over a ticket. */
const Press = memo(function Press({ frame, trip, y, id, name, gone, dispatch }: PressProps) {
  const { tall, leg } = frame
  const width = widthOf(frame, trip)
  // The second half of a double click lands on whoever has just moved in there, when nothing is replayed.
  const cancel = ({ detail }: MouseEvent) => detail < 2 && dispatch({ type: 'cancel', id })
  return (
    <Spot x={xOf(frame, trip.from)} y={y - tall / 2 - 6} width={(trip.to - trip.from) * leg} height={tall + 12}>
      <button type="button" className="part-button" aria-label={name} aria-disabled={gone} onClick={gone ? undefined : cancel}>
        <Mark units width={width} height={tall}>
          <path d={ticketPath(width, tall)} />
        </Mark>
      </button>
    </Spot>
  )
})

/** A row, or a button, with its quota where the figure has two. */
const ofQuota = ({ drawing, quotas }: Words<string>, text: string, quota: rail.Quota) => drawing.ofQuota?.(text, quotas[quota]) ?? text

/** The drawing in words. */
function describe(words: Words<string>, { berths, seats, queues }: Rows, train: rail.Train) {
  const { stations, names, drawing } = words
  const along = (say: (from: string, to: string) => string, { from, to }: rail.Trip) => say(stations[from]!, stations[to]!)
  const holder = (id: number) => along((from, to) => drawing.holds(names[id]!, from, to), train.passengers[id]!.trip)
  const onBerth = (index: number) =>
    drawing.row(
      ofQuota(words, words.berth(index + 1), train.berths[index]!),
      rail.rowOf(train, berthAt(index)).map(({ trip, passenger }) => (passenger === null ? along(drawing.empty, trip) : holder(passenger))).join(', '),
    )
  const sharing = rail.sharersOf(train).map((id, i) => drawing.row(drawing.sharing!(words.status('RAC', i + 1)), holder(id)))
  const waiting = (Object.keys(queues) as rail.Quota[]).flatMap((quota) =>
    rail.queueOf(train, quota).map((id, i) => drawing.row(ofQuota(words, words.status('WL', i + 1), quota), holder(id))),
  )
  return [
    drawing.line,
    ...berths.map((_, index) => onBerth(index)),
    ...(seats && !sharing.length ? [drawing.noSharing] : sharing),
    ...(waiting.length ? waiting : [drawing.noQueue]),
  ].join(' ')
}

export function CancelFigure<Key extends string>({ number, words, you, cancellations, places, captionRoom }: Props<Key>) {
  const { figure, state, dispatch } = useCancelling(cancellations)
  const [resets, setResets] = useState(0)
  const { shots, at, left } = state
  const shot = shots[at]!
  const { train, news } = toldBy(state)
  // With the shot in which your own ticket changes. The caption waits until everybody is there.
  const now = rail.seen(shot, you)
  const status = now.status as keyof typeof words.verdict
  const ticket = ({ status: code, number: n }: rail.Standing) => words.status(code, n)
  const heightIn = useHeights(places, shot, left)
  const { names } = words
  const { passengers } = shot.train
  const tripOf = (id: number) => {
    const { trip, quota } = passengers[id]!
    return ofQuota(words, words.trip(words.stations[trip.from]!, words.stations[trip.to]!), quota)
  }
  const { seats } = places.wide
  const lastToGo = left.at(-1)

  return (
    <Figure
      ref={figure}
      number={number}
      title={words.title}
      caption={
        news
          ? words.caption[news.key]({
              ...news,
              by: names[news.by]!,
              other: news.other === null ? '' : names[news.other]!,
              quota: words.quotas[passengers[news.by]!.quota],
            })
          : words.start
      }
      captionRoom={captionRoom}
      sayCaption
      hold={isMoving(state)}
      description={describe(words, places.wide, train)}
      onReset={() => {
        dispatch({ type: 'reset' })
        setResets(resets + 1)
      }}
      note={words.note}
      readouts={
        <>
          <Readout value={words.verdict[status]} tone={status === 'CNF' ? 'pass' : undefined} room={seats ? words.verdict.RAC : words.verdict.WL} />
          <Readout label={words.readouts.booking} value={ticket(train.passengers[you]!.bookedAs)} />
          <Readout label={words.readouts.current} value={ticket(now)} room={seats ? words.status('RAC', seats.at.length) : ticket(train.passengers[you]!.bookedAs)} />
        </>
      }
    >
      <Stage
        wide={{ height: places.wide.height }}
        narrow={{ height: places.narrow.height }}
        art={({ name }) => {
          const rows = places[name]
          return (
            <>
              <Bunks rows={rows} />
              {/* While somebody is on their way up, the ticket they will cover is still to be seen. */}
              {rail.traces(shot.queue, left).map(({ passenger, place, stretch }) => (
                <Ticket key={`${passenger} ${stretch.from}`} frame={rows.frame} trip={stretch} y={rows.berths[place.index]!} way="past" />
              ))}
              {passengers.map(({ trip, place, gone }, id) => {
                if (gone || shot.placed.includes(id)) return null
                return <Ticket key={id} frame={rows.frame} trip={trip} y={heightIn(name, id)} tall={place?.on === 'seat' ? rows.seats!.tall : undefined} you={id === you} />
              })}
            </>
          )
        }}
        marks={({ name }) => {
          const rows = places[name]
          const { frame } = rows

          /**
           * Somebody's name, and the button that cancels them. Whoever has just got a place is drawn here and not in `art`, so
           * that on their way there they pass over every other name. A name is one element all the way from queue to berth: a
           * new one would start from where it belongs, ahead of its ticket.
           */
          const person = (id: number, button?: ReactNode) => {
            const { trip, place } = passengers[id]!
            const y = heightIn(name, id)
            const isLive = shot.placed.includes(id)
            const onTop = shot.lift === id ? 'on-top' : ''
            return (
              <Fragment key={id}>
                {isLive && (
                  <Over className={onTop}>
                    <Ticket frame={frame} trip={trip} y={y} tall={place!.on === 'seat' ? rows.seats!.tall : undefined} way="live" you={id === you} />
                  </Over>
                )}
                {button}
                <Label at={{ x: midOf(frame, trip), y }} settled bare strong={id === you} className={isLive ? `on-signal ${onTop}` : ''}>
                  {place?.on === 'seat' ? words.onSeat(names[id]!, ticket(rail.seen(shot, id))) : names[id]}
                </Label>
              </Fragment>
            )
          }
          const press = (id: number, index: number, isGone?: boolean) => (
            <Press
              frame={frame}
              trip={passengers[id]!.trip}
              y={rows.berths[index]!}
              id={id}
              name={isGone ? words.cancelled(names[id]!) : words.cancel(names[id]!, tripOf(id))}
              gone={isGone}
              dispatch={dispatch}
            />
          )
          /** What is left of a person who cancelled: the same button, in the same place among its neighbours. */
          const leaver = (id: number, index: number) => (
            <Fragment key={id}>
              {false}
              {press(id, index, true)}
            </Fragment>
          )

          return (
            <>
              <RowNames rows={rows} words={words} />
              {!lastToGo && (
                <Label at={{ x: xOf(frame, 0), y: rows.hint }} anchor="start" soft className="needs-js">
                  {words.hint}
                </Label>
              )}
              {/* New ones after a Reset, or the old names would slide home over tickets that are there at once. */}
              <Fragment key={resets}>
                {rail.traces(shot.train, left).map(
                  ({ passenger, place, stretch, whole }) =>
                    whole && (
                      <Label key={passenger} at={{ x: midOf(frame, stretch), y: rows.berths[place.index]! }} soft>
                        {names[passenger]}
                      </Label>
                    ),
                )}
                {[
                  ...passengers.flatMap(({ place, gone }, id) => (gone || place?.on === 'berth' ? [] : [person(id)])),
                  ...rows.berths.flatMap((_, index) => [
                    // Under the button of whoever has moved in, so that a finger reaches that one.
                    ...(lastToGo?.place.index === index ? [leaver(lastToGo.passenger, index)] : []),
                    ...rail
                      .rowOf(shot.train, berthAt(index))
                      .flatMap(({ passenger: id }) => (id === null ? [] : [person(id, id === you ? undefined : press(id, index))])),
                  ]),
                ]}
              </Fragment>
            </>
          )
        }}
      />
    </Figure>
  )
}
