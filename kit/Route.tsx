import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useFigure } from './context'
import { fmt } from './format'
import { pathOf, type Point } from './geometry'
import { Arrowhead } from './Mark'
import { glide, useOnScreen } from './motion'
import { Over } from './Stage'
import { vars } from './style'

export interface RouteProps {
  /** Two or more points. */
  points: readonly Point[]
  /** 'route' while it is in use or still to come, 'object' for one that is done, 'context' and 'past' as elsewhere. */
  line?: 'route' | 'object' | 'detail' | 'context' | 'past'
  /** Where the arrowheads are. */
  heads?: 'end' | 'both' | 'none'
  /** What travels along it: a <Mark> without a place. Without one this is only the line. */
  children?: ReactNode
  /** Where the token stands, from 0 to 1. While it travels by itself, where it stops. */
  progress?: number
  /** A new value here sends the token from the start to `progress` in --t-travel. Null, or the same value, keeps it still. */
  run?: string | number | null
  /** The token has arrived, or was cut short because the figure left the screen or another run began. */
  onArrive?: (how: 'arrived' | 'cut') => void
}

/** The point some way along a route, from 0 to 1. */
export function along(points: readonly Point[], progress: number): Point {
  const lengths = points.slice(1).map((point, i) => Math.hypot(point.x - points[i]!.x, point.y - points[i]!.y))
  let left = lengths.reduce((sum, length) => sum + length, 0) * progress
  for (const [i, length] of lengths.entries()) {
    const [from, to] = [points[i]!, points[i + 1]!]
    if (left <= length || i === lengths.length - 1) {
      const share = length ? left / length : 0
      return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
    }
    left -= length
  }
  return points[0]!
}

/**
 * A line that something travels along, with an open arrowhead, and the token on it if there is one. With reduced motion
 * nothing travels: the line is drawn from end to end and the token stands where it would have stopped.
 */
export function Route({ points, line = 'route', heads = 'end', children, progress = 1, run = null, onArrive }: RouteProps) {
  const { root } = useFigure()
  const isOnScreen = useOnScreen(root)
  const token = useRef<HTMLSpanElement>(null)
  const stop = useRef<(() => void) | null>(null)
  const latest = useRef({ points, progress, onArrive })
  useLayoutEffect(() => {
    latest.current = { points, progress, onArrive }
  })
  const rest = along(points, progress)

  const ran = useRef(run)
  useLayoutEffect(() => {
    if (run === ran.current) return
    ran.current = run
    if (run === null) return
    const place = (share: number) => {
      const now = latest.current
      const { x, y } = along(now.points, share * now.progress)
      token.current?.style.setProperty('--x', String(fmt(x)))
      token.current?.style.setProperty('--y', String(fmt(y)))
    }
    let isOver = false
    const end = (how: 'arrived' | 'cut') => {
      if (isOver) return
      isOver = true
      stop.current = null
      halt()
      place(1)
      latest.current.onArrive?.(how)
    }
    let halt = () => {}
    place(0)
    halt = glide('--t-travel', place, () => end('arrived'))
    if (!isOver) stop.current = () => end('cut')
    return () => stop.current?.()
  }, [run])
  useEffect(() => {
    if (!isOnScreen) stop.current?.()
  }, [isOnScreen])

  const className = line === 'object' ? '' : `line-${line}`
  return (
    <>
      <Over>
        <path className={className} d={pathOf(points)} />
      </Over>
      {heads !== 'none' && <Arrowhead at={points.at(-1)!} from={points.at(-2)!} className={headClass(line)} />}
      {heads === 'both' && <Arrowhead at={points[0]!} from={points[1]!} className={headClass(line)} />}
      {children && (
        <span
          ref={token}
          className="stage-mark"
          style={vars({ '--x': fmt(rest.x), '--y': fmt(rest.y) })}
          aria-hidden="true"
        >
          {children}
        </span>
      )}
    </>
  )
}

/** An arrowhead is never dashed: strokes this short would turn to dust. */
const headClass = (line: RouteProps['line']) =>
  line === 'object' ? '' : line === 'context' || line === 'past' ? 'line-context' : 'line-detail'
