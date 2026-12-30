import { Hatch } from '@/kit/Hatch'
import { Mark } from '@/kit/Mark'
import { moveTo, type Way } from '@/kit/objects/ways'
import { vars } from '@/kit/style'
import type { Trip } from '@/lib/rail'
import { midOf, Ticket, ticketPath, widthOf, type Frame } from './berth-chart'

interface NamedTicketProps {
  frame: Frame
  trip: Trip
  name: string
  way?: Way
  /** The reader's own. */
  you?: boolean
  /** Under a finger. The kit draws whatever is held a tenth larger, and a ticket has to stay as long as its trip. */
  held?: boolean
  /** The stretches of it that somebody else has where it is held now. */
  taken?: readonly Trip[]
}

/** Whether a stretch of a ticket runs under the name in its middle. Hatching there would cut through the letters. */
export const isUnderName = ({ from, to }: Trip, stretch: Trip) => stretch.from <= (from + to) / 2 && stretch.to >= (from + to) / 2

/** What the kit's `.handle-place[data-held] .handle-look` does, undone along the route only. */
const AS_LONG = 'calc(1 / 1.1) 1'

/**
 * A ticket with its name on it, for the inside of a handle or of a label. The two are one thing to whatever moves them. As
 * two things that glide side by side they part as soon as a slow phone takes too long over a frame.
 */
export const NamedTicket = ({ frame, trip, name, way = 'subject', you, held, taken = [] }: NamedTicketProps) => {
  const own = { ...frame, left: frame.left - midOf(frame, trip) }
  const parts = taken.map((stretch) => (
    <path key={stretch.from} transform={moveTo(midOf(own, stretch), 0)} d={ticketPath(widthOf(frame, stretch), frame.tall)} />
  ))
  // On paper where hatching runs under it, and straight on the ticket everywhere else.
  const onPaper = taken.some((stretch) => isUnderName(trip, stretch))
  const look = ['stage-label', !onPaper && 'label-bare', you && 'label-strong', way === 'live' && !onPaper && 'on-signal']
  return (
    <span style={vars({ display: 'grid', placeItems: 'center' })}>
      <span style={vars({ display: 'grid', gridArea: '1 / 1', scale: held ? AS_LONG : 1, transition: 'scale var(--t-quick) var(--ease)' })}>
        <Mark units width={widthOf(frame, trip)} height={frame.tall}>
          <Ticket frame={own} trip={trip} y={0} way={way} you={you} />
          {parts.length > 0 && (
            <>
              <g className="solid">{parts}</g>
              <Hatch name="taken">{parts}</Hatch>
            </>
          )}
        </Mark>
      </span>
      <span className={look.filter(Boolean).join(' ')} style={vars({ gridArea: '1 / 1', zIndex: 1 })}>
        {name}
      </span>
    </span>
  )
}
