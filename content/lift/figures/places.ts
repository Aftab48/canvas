import type { Layout, Point } from '@/kit/geometry'
import type { Axis, House } from './building'

/** Where things stand in figures 1, 2 and 3, which have one building with one lift and a chart beside it. */
interface Places {
  house: House
  /** From where to where the floor lines go on as the lines of the chart. */
  chart: readonly [from: number, to: number]
  /** The ends of the time axis and its height. Each figure says how long it is and where its numbers stand. */
  axis: Pick<Axis, 'from' | 'to' | 'y'>
  /** The middle of the floor numbers, and the left edge of the time and its pace. */
  numbers: number
  clock: Point
}

/** The heights of the two drawings. */
export const HEIGHTS = { narrow: { height: 440 }, wide: { height: 456 } }

/** How far up the hairline of the pen goes: past the highest floor, and short of the edge. */
export const PEN_TOP = 34

export const PLACES: Record<Layout['name'], Places> = {
  narrow: {
    house: { top: 8, ground: 376, pitch: 38, left: 26, shafts: [126], car: { width: 36, height: 32 }, person: 25, stand: 20, gap: 14 },
    chart: [156, 338],
    axis: { from: 162, to: 338, y: 406 },
    numbers: 12,
    clock: { x: 26, y: 409 },
  },
  wide: {
    house: { top: 8, ground: 376, pitch: 38, left: 48, shafts: [236], car: { width: 44, height: 32 }, person: 26, stand: 21, gap: 18 },
    chart: [298, 836],
    axis: { from: 304, to: 836, y: 406 },
    numbers: 28,
    clock: { x: 48, y: 409 },
  },
}
