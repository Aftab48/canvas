import { Mark } from '@/kit/Mark'
import type { Way } from '@/kit/objects/ways'
import { vars } from '@/kit/style'
import type { Trip } from '@/lib/rail'
import { midOf, Ticket, widthOf, type Frame } from './berth-chart'

interface NamedTicketProps {
  frame: Frame
  trip: Trip
  name: string
  way?: Way
  /** The reader's own. */
  you?: boolean
}

/**
 * A ticket with its name on it, for the inside of a handle or of a label. The two are one thing to whatever moves them. As
 * two things that glide side by side they part as soon as a slow phone takes too long over a frame.
 */
export const NamedTicket = ({ frame, trip, name, way = 'subject', you }: NamedTicketProps) => (
  <span style={vars({ display: 'grid', placeItems: 'center' })}>
    <span style={vars({ display: 'grid', gridArea: '1 / 1' })}>
      <Mark units width={widthOf(frame, trip)} height={frame.tall}>
        <Ticket frame={{ ...frame, left: frame.left - midOf(frame, trip) }} trip={trip} y={0} way={way} you={you} />
      </Mark>
    </span>
    <span className={`stage-label label-bare ${you ? 'label-strong' : ''} ${way === 'live' ? 'on-signal' : ''}`} style={vars({ gridArea: '1 / 1', zIndex: 1 })}>
      {name}
    </span>
  </span>
)
