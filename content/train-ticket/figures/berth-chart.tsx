import { memo } from 'react'
import { fmt } from '@/kit/format'
import { moveTo, ways, type Way } from '@/kit/objects/ways'
import { vars } from '@/kit/style'
import { STATIONS, type Trip } from '@/lib/rail'

// The drawing that every figure of this essay shares. The route runs along the top, and everything under it is on the same
// scale: a ticket is as long as its trip, so it stands over the stretch it is for, on a berth or in the queue. Tickets never
// move sideways, only up. No hooks here: the still of the contents page is drawn on the server only.

export interface Frame {
  /** Where the first station stands, and how far it is from one station to the next. */
  left: number
  leg: number
  /** Where the names of the rows end, to the left of the drawing. */
  names: number
  /** The height of the route line, and how far down the hairlines under its stations go. */
  route: number
  foot: number
  /** How tall a ticket is. */
  tall: number
}

/** The same in every figure, so that a station stands in one place on every drawing of the essay. */
export const SCALE = {
  narrow: { left: 54, leg: 56, names: 42 },
  wide: { left: 108, leg: 140, names: 86 },
} as const

type Across = Pick<Frame, 'left' | 'leg'>
export const xOf = ({ left, leg }: Across, station: number) => left + leg * station
export const midOf = (frame: Across, { from, to }: Trip) => xOf(frame, (from + to) / 2)
/** A ticket keeps clear of its stations, so that two which meet there are two. */
export const widthOf = ({ leg }: Pick<Frame, 'leg'>, { from, to }: Trip) => (to - from) * leg - 3

const stationsOf = (frame: Across) => Array.from({ length: STATIONS }, (_, station) => xOf(frame, station))

/** The dots on the route line. A figure that lights a part of the line draws them again over it. */
export const Stations = ({ frame }: { frame: Frame }) => (
  <path
    className="dots"
    style={vars({ '--dot': 'calc(var(--dot-3) + var(--dot-2))' })}
    d={stationsOf(frame).map((x) => `M${x} ${frame.route}h.01`).join('')}
  />
)

/** The line the train runs on, its stations, and a hairline from each down through every row. */
export const RouteLine = memo(function RouteLine({ frame }: { frame: Frame }) {
  const { route, foot } = frame
  const stations = stationsOf(frame)
  return (
    <>
      <path className="line-context" strokeOpacity={0.45} d={stations.map((x) => `M${x} ${route}V${foot}`).join('')} />
      <path d={`M${stations[0]} ${route}H${stations.at(-1)}`} />
      <Stations frame={frame} />
    </>
  )
})

interface BerthProps {
  frame: Frame
  /** The middle of the tickets on it, and how tall they are together. */
  y: number
  tall?: number
}

/** A berth: a plank with a post at each end. The bare paper between the posts is what nobody has bought. */
export const Berth = memo(function Berth({ frame, y, tall = frame.tall }: BerthProps) {
  const [left, right] = [xOf(frame, 0) - 5, xOf(frame, STATIONS - 1) + 5]
  // A plank any nearer to the tickets runs together with their lower line where a unit is 0.7 px.
  const [post, plank, foot] = [tall / 2 + 2, tall / 2 + 3, tall / 2 + 7]
  return (
    <path
      className="solid"
      transform={moveTo(0, y)}
      d={`M${left} ${fmt(-post)}V${fmt(foot)}H${right}V${fmt(-post)}M${left} ${fmt(plank)}H${right}`}
    />
  )
})

/**
 * The outline of a ticket around 0,0, with half a hole bitten out of each end. Two tickets that meet at a station make one
 * punched hole there. A ticket too low for that is a plain box.
 */
export function ticketPath(width: number, tall: number) {
  const [x, y] = [fmt(width / 2), fmt(tall / 2)]
  const hole = tall < 14 ? 0 : fmt(Math.min(5, tall / 5))
  const bite = (end: number, down: 1 | -1) => (hole ? `V${-down * hole}A${hole} ${hole} 0 0 0 ${end} ${down * hole}` : '')
  return `M${-x} ${-y}H${x}${bite(x, 1)}V${y}H${-x}${bite(-x, -1)}Z`
}

export interface TicketProps {
  frame: Frame
  trip: Trip
  /** Its middle. */
  y: number
  tall?: number
  /** `past` is a ticket that somebody gave up. `live` is one that the last action gave a new place. */
  way?: Way
  /** The reader's own ticket has two lines along it, so that nobody needs a colour to find it. */
  you?: boolean
}

export const Ticket = memo(function Ticket({ frame, trip, y, tall = frame.tall, way = 'subject', you }: TicketProps) {
  const width = widthOf(frame, trip)
  const d = ticketPath(width, tall)
  const [end, line] = [fmt(width / 2 - 3.5), fmt(tall / 2 - 4)]
  return (
    <g transform={moveTo(midOf(frame, trip), y)}>
      <path className={ways[way === 'live' ? 'subject' : way].outline} d={d} />
      {way === 'live' && (
        <>
          <path className="live" stroke="none" d={d} />
          <path d={d} />
        </>
      )}
      {you && <path className={ways[way].inside} d={`M${-end} ${-line}H${end}M${-end} ${line}H${end}`} />}
    </g>
  )
})
