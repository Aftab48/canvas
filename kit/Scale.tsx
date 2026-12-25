import { clamp, pathOf, type Point } from './geometry'
import { Label } from './Label'
import { Over } from './Stage'

export interface ScaleProps {
  /** The ends of the line on the drawing. It runs level or upright. */
  from: Point
  to: Point
  /** The values at its ends. */
  min: number
  max: number
  /** The values that get a tick. */
  ticks: readonly number[]
  /** The number under a tick, or null for a tick without one. */
  format?: (value: number) => string | null
  /** 'object' when a handle rides on it, 'detail' when it only measures. */
  line?: 'object' | 'detail'
  /** Puts the ticks and the numbers above a level line, or to the left of an upright one. */
  before?: boolean
}

/** Length of a tick in drawing units. */
const TICK = 8
/** How far a number stands from a level line and from an upright one, in CSS pixels: clear of a handle on the line. */
const BELOW = 21
const BESIDE = 14

/** A line with ticks and numbers: hours of a day, seconds of a deadline. */
export function Scale({ from, to, min, max, ticks, format = String, line = 'detail', before }: ScaleProps) {
  const isLevel = from.y === to.y
  const side = before ? -1 : 1
  const at = (value: number) => {
    const share = clamp((value - min) / (max - min), 0, 1)
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
  }
  const tick = ({ x, y }: Point) => (isLevel ? { x, y: y + side * TICK } : { x: x + side * TICK, y })
  const beside = isLevel ? { dy: side * BELOW } : { dx: side * BESIDE }
  return (
    <>
      <Over>
        <path className={line === 'detail' ? 'line-detail' : undefined} d={pathOf([from, to])} />
        <path className="line-detail" d={ticks.map((value) => pathOf([at(value), tick(at(value))])).join('')} />
      </Over>
      {ticks.map((value) => {
        const text = format(value)
        const anchor = isLevel ? 'middle' : before ? 'end' : 'start'
        return (
          text !== null && (
            <Label key={value} at={at(value)} {...beside} anchor={anchor} soft>
              {text}
            </Label>
          )
        )
      })}
    </>
  )
}
