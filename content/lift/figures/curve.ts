import { fmt } from '@/kit/format'

/** The line of the average wait over the crowd, in figure 7: its paper, and the axis of the crowd under that. */
export interface Curve {
  from: number
  to: number
  /** Where a wait of nothing stands, and where one of CURVE_TOP seconds does. */
  bottom: number
  top: number
  y: number
  /** The crowds that have a number under the axis. */
  ticks: readonly number[]
}

/** The longest average wait on the paper, in seconds. Above it the line leaves the drawing. */
export const CURVE_TOP = 120

/** From 2 to 16 people a minute. */
export const xOfCrowd = ({ from, to }: Curve, perMinute: number) => fmt(from + ((to - from) * (perMinute - 2)) / 14)
const heightOf = ({ bottom, top }: Curve, seconds: number) => fmt(bottom - ((bottom - top) * seconds) / CURVE_TOP)
/** No further than the edge of the paper. */
export const yOfWait = (curve: Curve, seconds: number) => heightOf(curve, Math.min(seconds, CURVE_TOP))

/** The line as far as it is worked out, from the left. */
export function lineOf(curve: Curve, people: readonly number[], waits: readonly (number | undefined)[]) {
  const until = waits.indexOf(undefined)
  return waits
    .slice(0, until < 0 ? undefined : until)
    .map((wait, i) => `${i ? 'L' : 'M'}${xOfCrowd(curve, people[i]!)} ${heightOf(curve, wait!)}`)
    .join('')
}
