import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, type ReactNode, type Ref } from 'react'
import { useFigure, useStage } from './context'
import { fmt } from './format'
import { along, pathOf, type Point } from './geometry'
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
  /**
   * A new value here sends the token from the start to `progress` in --t-travel. So does the first one, if the route comes
   * into a drawing that is there already. Null, or the same value, keeps it still.
   */
  run?: string | number | null
  /**
   * For a token that a clock moves: a ref that receives a function. Call it every frame with a place from 0 to 1, and the
   * token goes there without React drawing the figure again.
   */
  driver?: Ref<(progress: number) => void>
  /**
   * The token has arrived, or was cut short because the figure left the screen or the window crossed 700 px. A trip that
   * the figure ends itself, with another run, with null or by taking the route away, says nothing.
   */
  onArrive?: (how: 'arrived' | 'cut') => void
}

/**
 * A line that something travels along, with an open arrowhead, and the token on it if there is one. With reduced motion
 * nothing travels: the line is drawn from end to end and the token stands where it would have stopped.
 */
export function Route({ points, line = 'route', heads = 'end', children, progress = 1, run = null, driver, onArrive }: RouteProps) {
  const { root } = useFigure()
  const { isStanding } = useStage()
  const isOnScreen = useOnScreen(root)
  const token = useRef<HTMLSpanElement>(null)
  const stop = useRef<(() => void) | null>(null)
  const latest = useRef({ points, progress, onArrive })
  useLayoutEffect(() => {
    latest.current = { points, progress, onArrive }
  })
  const rest = along(points, progress)

  const place = useCallback((share: number) => {
    const { x, y } = along(latest.current.points, share)
    token.current?.style.setProperty('--x', String(fmt(x)))
    token.current?.style.setProperty('--y', String(fmt(y)))
  }, [])
  // After every render, on purpose. Both drawings share the ref for a moment while a figure wakes up, and the hidden one
  // empties it as it goes.
  useImperativeHandle(driver, () => place)

  const ran = useRef<RouteProps['run']>(undefined)
  useLayoutEffect(() => {
    // A route that comes with its drawing stays still: the figure is waking up, or the window has crossed 700 px.
    if (ran.current === undefined && !isStanding()) ran.current = run
    if (run === ran.current) return
    ran.current = run
    const go = (share: number) => place(share * latest.current.progress)
    // The trip before this one may have left the token halfway, where React doesn't know it is.
    if (run === null) return go(1)
    let halt = () => {}
    const end = (how: 'arrived' | 'cut') => {
      stop.current = null
      halt()
      go(1)
      latest.current.onArrive?.(how)
    }
    stop.current = () => end('cut')
    go(0)
    halt = glide('--t-travel', go, () => end('arrived'))
    return () => {
      ran.current = undefined
      // With the whole drawing on its way out, the figure can't know that nothing will arrive.
      if (!isStanding()) stop.current?.()
      stop.current = null
      halt()
    }
  }, [run, place, isStanding])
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
