import { memo } from 'react'
import { Label } from '@/kit/Label'
import type { Trip } from '@/lib/rail'
import { xOf, type Frame } from './berth-chart'

// What the rows and stations of figures 2 and 3 are called, on the drawing and in the description.

interface StationsProps {
  frame: Frame
  stations: readonly string[]
  /** How far above the line, in pixels. */
  dy: number
  /** Stations outside this trip step back. */
  trip?: Trip
}

export const StationNames = memo(function StationNames({ frame, stations, dy, trip }: StationsProps) {
  return stations.map((station, i) => (
    <Label key={station} at={{ x: xOf(frame, i), y: frame.route }} dy={dy} soft={trip && (i < trip.from || i > trip.to)}>
      {station}
    </Label>
  ))
})

interface BerthsProps {
  frame: Frame
  /** The middle of each berth, and its name. */
  berths: readonly number[]
  berth: (n: number) => string
}

export const BerthNames = memo(function BerthNames({ frame, berths, berth }: BerthsProps) {
  return berths.map((y, i) => (
    <Label key={y} at={{ x: frame.names, y }} anchor="end" soft>
      {berth(i + 1)}
    </Label>
  ))
})

interface Words {
  stations: readonly string[]
  drawing: { row: (row: string, who: string) => string; holds: (name: string, from: string, to: string) => string; empty: (from: string, to: string) => string }
}

/** One row in words: who holds which stretch. A stretch without a name is empty. */
export const rowInWords = ({ stations, drawing }: Words, row: string, parts: readonly { trip: Trip; name: string | null }[]) =>
  drawing.row(
    row,
    parts
      .map(({ trip, name }) => {
        const [from, to] = [stations[trip.from]!, stations[trip.to]!]
        return name === null ? drawing.empty(from, to) : drawing.holds(name, from, to)
      })
      .join(', '),
  )
