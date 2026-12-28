import { layoutOval, type Noise } from './judge'
import { measure } from './measure'
import type { Point } from './range'
import { solve } from './solve'
import type { Ellipse } from './uncertainty'

// What figure 6 makes of satellites on a ring round the phone, where only their directions count: the verdict, the part
// of the ring they cover, and the key of the caption. Directions are degrees clockwise from the right, as `bunch` in
// place.ts keeps them: unwrapped, and rising in ring order.

const PHONE: Point = { x: 0, y: 0 }
/** How far off the satellites are in the model, in metres. Any other distance gives the same oval. */
const AWAY = 1000

/** The point this far from 0,0 in a direction. */
export const towards = (degrees: number, distance: number): Point => {
  const way = (degrees * Math.PI) / 180
  return { x: distance * Math.cos(way), y: distance * Math.sin(way) }
}

/**
 * `oclock` for a direction, 1 to 12. Four satellites evenly round the ring stand exactly between two hours, where that
 * one would leave the choice to the last digit of a sine.
 */
export const hourOf = (degrees: number) => ((Math.round((degrees + 90) / 30) % 12) + 12) % 12 || 12

export interface RingReading {
  verdict: NonNullable<Ellipse['grade']>
  oval: Ellipse
  /** Where the phone says it is, in metres from where it is, once for each draw of the noise. */
  readings: Point[]
}

/**
 * The oval that satellites in these directions give, the verdict on it, and one reading for each seed. Satellites that
 * keep 25 degrees between them, as they do on the ring, always give an oval; for any that don't, this throws.
 */
export function judgeRing(angles: readonly number[], { seeds, sigma, confidence }: Noise & { seeds: readonly number[] }): RingReading {
  const satellites = angles.map((angle) => towards(angle, AWAY))
  const oval = layoutOval(satellites, PHONE, { sigma, confidence })
  if (!oval.ok || !oval.grade) throw new Error('Satellites this close together give no oval')
  const readings = seeds.flatMap((seed) => {
    const timings = measure(satellites, PHONE, { sigma, seed }).map(({ range }) => range)
    const fix = solve(satellites, timings, { start: PHONE, sigma })
    return fix.ok ? [{ x: fix.estimate.x, y: fix.estimate.y }] : []
  })
  return { verdict: oval.grade, oval, readings }
}

export interface RingArc {
  /** Clockwise from the first satellite after the widest gap to the last one before it. `to - from` is what `fan` gives. */
  from: number
  to: number
  /** The middle of each space between two neighbours inside it, the widest space first. */
  spaces: number[]
}

/** Two spaces that are closer in width than this many degrees are equal, whatever a sine made of them. */
const EQUAL = 0.01

/** The part of the ring that satellites cover. When several gaps are the widest, it is the last of them that stays uncovered. */
export function ringArc(angles: readonly number[]): RingArc {
  const gaps = angles.map((angle, i) => {
    const next = angles[i + 1] ?? angles[0]! + 360
    return { width: next - angle, middle: (angle + next) / 2 }
  })
  const widest = gaps.reduce((most, gap) => (gap.width > most.width - EQUAL ? gap : most))
  const from = angles[(gaps.indexOf(widest) + 1) % angles.length]!
  const to = from + 360 - widest.width
  const centre = (from + to) / 2
  // Those before the uncovered gap come a whole turn later.
  const spaces = gaps
    .filter((gap) => gap !== widest)
    .map(({ width, middle }) => ({ width, middle: middle < from ? middle + 360 : middle }))
    .sort((a, b) => (Math.abs(a.width - b.width) > EQUAL ? b.width - a.width : Math.abs(a.middle - centre) - Math.abs(b.middle - centre)))
  return { from, to, spaces: spaces.map(({ middle }) => middle) }
}

export interface Growth {
  /** Rounded down to 1, 1.5 or a whole number. */
  times: number
  /** False where it is exactly that, so that nothing says "more than twice" beside 18 m and 9 m. */
  isMore: boolean
}

/** How many times as far an oval reaches as at first, by the whole metres that a reader sees in the readout. */
export function growth(reach: number, first: number): Growth {
  const ratio = Math.round(reach) / Math.round(first)
  const times = ratio < 1.5 ? 1 : ratio < 2 ? 1.5 : Math.floor(ratio)
  return { times, isMore: ratio > times }
}

/** Which caption of figure 6 is true. */
export const ringCaption = ({ times }: Growth, moved: boolean) => (!moved ? 'start' : times === 1 ? 'spread' : 'stretched')
