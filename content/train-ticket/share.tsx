'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import { Label } from '@/kit/Label'
import { CANCEL_SOMEBODY, cancel, queueOf, rowOf, type Trip } from '@/lib/rail'
import { trainTicketFigure1 as words } from '@/strings/en'
import { Berth, midOf, RouteLine, Ticket, xOf } from './figures/berth-chart'

const FRAME = { left: 112, leg: 88, names: 98, route: 166, foot: 315, tall: 30 }
/** Two of the four berths, and the first in the queue under them, whose number would stand on the small "Canvas". */
const [BERTHS, QUEUE] = [[199, 243], 290]

const { train: before, you } = CANCEL_SOMEBODY
/** Meera gives up the berth that you have been waiting for. */
const { train } = cancel(before, 0)

interface Placed {
  id: number
  trip: Trip
  y: number
}
const placed: Placed[] = [
  ...BERTHS.flatMap((y, index) => rowOf(train, { on: 'berth', index }).flatMap(({ passenger: id, trip }) => (id === null ? [] : [{ id, trip, y }]))),
  ...queueOf(train, 'GN').slice(0, 1).map((id) => ({ id, trip: train.passengers[id]!.trip, y: QUEUE })),
]

/** Figure 1 after its first cancellation and not at rest, where nothing in it is yellow: the ticket has its berth. */
export default function Share(card: CardWords) {
  return (
    <ShareCard
      {...card}
      titleWidth={544}
      art={() => (
        <>
          <RouteLine frame={FRAME} />
          {BERTHS.map((y) => (
            <Berth key={y} frame={FRAME} y={y} />
          ))}
          {placed.map(({ id, trip, y }) => (
            <Ticket key={id} frame={FRAME} trip={trip} y={y} way={id === you ? 'live' : 'subject'} you={id === you} />
          ))}
        </>
      )}
      marks={() => (
        <>
          {words.stations.map((station, i) => (
            <Label key={station} at={{ x: xOf(FRAME, i), y: FRAME.route }} dy={-19}>
              {station}
            </Label>
          ))}
          {BERTHS.map((y, i) => (
            <Label key={y} at={{ x: FRAME.names, y }} anchor="end" soft>
              {words.berth(i + 1)}
            </Label>
          ))}
          {placed.map(({ id, trip, y }) => (
            <Label key={id} at={{ x: midOf(FRAME, trip), y }} bare strong={id === you} className={id === you ? 'on-signal' : undefined}>
              {words.names[id]}
            </Label>
          ))}
        </>
      )}
    />
  )
}
