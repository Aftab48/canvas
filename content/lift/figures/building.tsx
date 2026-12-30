import { memo, type ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { vars } from '@/kit/style'
import * as lift from '@/lib/lift'

// Everything here is drawn without hooks, because the still of the contents page is made on the server from the same parts.

/** A building seen from its landings, with the wall in front of the shafts cut away. In drawing units. */
export interface House {
  /** The highest floor. */
  top: number
  /** Where the ground is, and how far it is from floor to floor. */
  ground: number
  pitch: number
  /** Where the landings begin. They end at the first shaft. */
  left: number
  /** The middle of each shaft. */
  shafts: readonly number[]
  car: { width: number; height: number }
  /** How tall somebody is. */
  person: number
  /** From the shaft to the first in a queue, and from each of them to the next. */
  stand: number
  gap: number
}

/** Between a car and the walls of its shaft. */
const CLEAR = 3

export const yOf = (house: House, floor: number) => fmt(house.ground - floor * house.pitch)
export const roofOf = (house: House) => yOf(house, house.top + 1)
/** Where the landings end: the near wall of the first shaft. */
export const doorOf = ({ shafts, car }: House) => shafts[0]! - car.width / 2 - CLEAR

/** The fill of whoever or whatever the reader looks out for: "you", and a button that is lit. It keeps its outline. */
export const ink = vars({ fill: 'var(--ink)' })

/**
 * Walls, roof, floors and shafts. `chart` carries the floor lines on to the right, as the lines of a chart that has the
 * same floors up its side. `across` carries them on in front of the shafts, for people who walk there.
 */
export const Walls = memo(function Walls({ house, chart, across }: { house: House; chart?: readonly [from: number, to: number]; across?: boolean }) {
  const { ground, left, shafts, car, top } = house
  const half = car.width / 2 + CLEAR
  const right = shafts.at(-1)! + half
  const roof = roofOf(house)
  const floors = Array.from({ length: top + 1 }, (_, floor) => yOf(house, floor))
  /** From one shaft to the next, the first of them from the wall. */
  const landings = shafts.map((x, i) => [i ? shafts[i - 1]! + half : left, x - half] as const)
  return (
    <>
      {chart && (
        <path className="line-context" style={vars({ strokeWidth: 'var(--line-fine)' })} d={floors.map((y) => `M${chart[0]} ${y}H${chart[1]}`).join('')} />
      )}
      {across && (
        <path className="line-context" style={vars({ strokeWidth: 'var(--line-fine)' })} d={floors.slice(1).map((y) => `M${fmt(shafts[0]! - half)} ${y}H${fmt(right)}`).join('')} />
      )}
      <path className="line-detail" d={floors.slice(1).flatMap((y) => landings.map(([from, to]) => `M${fmt(from)} ${y}H${fmt(to)}`)).join('')} />
      <path className="line-context" d={shafts.map((x) => `M${fmt(x - half)} ${ground}V${roof}M${fmt(x + half)} ${ground}V${roof}`).join('')} />
      <path d={`M${left - 6} ${ground}H${right + 3}M${left} ${ground}V${roof}H${right}V${ground}`} />
    </>
  )
})

/** Two legs, `stride` apart: 0 for somebody who stands, 1 in the middle of a step. */
export function legsOf(height: number, stride = 0) {
  const hip = fmt(-0.36 * height)
  const leg = (side: 1 | -1) => `M${fmt(side * 0.095 * height)} ${hip}L${fmt(side * (0.095 + 0.14 * stride) * height)} 0`
  return leg(-1) + leg(1)
}

/** How large somebody is before their lines are object lines. */
const LARGE = 18

/** Somebody with their feet on 0,0. `legs` takes the place of the standing ones, for legs that a clock moves. */
export function Body({ height, inked, legs }: { height: number; inked?: boolean; legs?: ReactNode }) {
  const half = 0.19 * height
  return (
    <g className={height < LARGE ? 'line-detail' : undefined}>
      <g style={inked ? vars({ strokeWidth: height < LARGE ? 'var(--line-object)' : 'var(--line-ring)' }) : undefined}>
        {legs ?? <path d={legsOf(height)} />}
      </g>
      <g className="solid" style={inked ? ink : undefined}>
        <path d={`M${fmt(-half)} ${fmt(-0.32 * height)}V${fmt(-0.52 * height)}a${fmt(half)} ${fmt(0.9 * half)} 0 0 1 ${fmt(2 * half)} 0V${fmt(-0.32 * height)}Z`} />
        <circle cy={fmt(-0.86 * height)} r={fmt(0.135 * height)} />
      </g>
    </g>
  )
}

/** The doors let through what is behind them: whoever is inside goes soft as they shut. */
export const frosted = { className: 'solid line-detail', fillOpacity: 0.6 }
/** The same in a car that is yellow, and thinner, because yellow over somebody drawn on yellow hides more of them. */
export const frostedYellow = { className: 'line-detail on-signal', style: vars({ fill: 'var(--signal)' }), fillOpacity: 0.35 }

/** The two leaves of a car's doors around the middle of its floor, from shut (0) to open (1), when they fold up at the sides. */
export function leavesOf({ width, height }: House['car'], doors = 0) {
  const leaf = fmt((width / 2) * (1 - 0.86 * doors))
  return [-width / 2, width / 2 - leaf].map((x) => ({ x: fmt(x), y: -height, width: leaf, height }))
}

/** A line of time under the drawing, from second 0 at `from` to second `end` at `to`. */
export interface Axis {
  from: number
  to: number
  y: number
  end: number
  ticks: readonly number[]
  /** The number under a tick. Seconds, with the unit at the last one, if it is left out. */
  format?: (time: number) => string
}

export const xOf = ({ from, to, end }: Axis, time: number) => fmt(from + ((to - from) * time) / end)

/**
 * The way a lift goes as a line on the chart: `track` from second 0 to `until`, for a lift that stood on `floor`. A run is
 * drawn as a point every `step` seconds, which is a curve to the eye.
 */
export function traceOf(house: House, axis: Axis, track: readonly lift.Stretch[], floor: number, until: number, step = 0.5) {
  const times = [0, until]
  for (const { phase, start, end } of track) {
    times.push(start, end)
    if (phase === 'moving') for (let time = start + step; time < end; time += step) times.push(time)
  }
  return [...new Set(times)]
    .filter((time) => time <= until)
    .sort((a, b) => a - b)
    .map((time, i) => `${i ? 'L' : 'M'}${xOf(axis, time)} ${yOf(house, lift.placeAt(track, floor, time).floor)}`)
    .join('')
}
