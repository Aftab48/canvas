import { fmt } from '@/kit/format'
import type { Trip } from '@/lib/rail'
import { Stations, xOf, type Frame } from './berth-chart'

interface StretchProps {
  frame: Frame
  trip: Trip
  /** The middle of the berth's tickets. */
  y: number
}

/** The stretch of a berth that a ticket would take if the finger let go now: lit from post to post, plank included. */
export function Stretch({ frame, trip, y }: StretchProps) {
  const [left, right] = [xOf(frame, trip.from), xOf(frame, trip.to)]
  const [top, plank, foot] = [-2, 3, 7].map((off, i) => fmt(y + (i ? 1 : -1) * (frame.tall / 2) + off))
  const d = `M${left} ${top}H${right}V${foot}H${left}Z`
  return (
    <>
      <path className="live" stroke="none" d={d} />
      <path d={`${d}M${left} ${plank}H${right}`} />
    </>
  )
}

/** The same stretch on the route line, over the line and under its stations. A finger on a berth doesn't cover this one. */
export function TripLine({ frame, trip }: Omit<StretchProps, 'y'>) {
  const d = `M${xOf(frame, trip.from)} ${frame.route}H${xOf(frame, trip.to)}`
  return (
    <>
      <path className="line-live-edge" d={d} />
      <path className="line-live" d={d} />
      <Stations frame={frame} />
    </>
  )
}
