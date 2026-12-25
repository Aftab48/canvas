import { useLayoutEffect, useMemo, useRef, useSyncExternalStore, type MouseEvent, type ReactNode } from 'react'
import { StageContext, useFigure, useStage } from './context'
import { fmt } from './format'
import { layoutOf, toDrawing, type Layout, type Point } from './geometry'
import { figureId } from './ids'
import { vars } from './style'

export interface StageProps {
  /** The drawing used from 700 px, in an 880-unit viewBox. */
  wide: { height: number; width?: number }
  /** The drawing used below that, in a 360-unit viewBox. Leave it out only if the wide one is legible at 360 px. */
  narrow?: { height: number; width?: number }
  /** The SVG of a layout: shapes and lines, in drawing units. */
  art?: (layout: Layout) => ReactNode
  /** What lies over it and keeps its size in pixels: labels, callouts, dimension lines, marks and handles. */
  marks?: (layout: Layout) => ReactNode
  /** A tap or a click anywhere on the drawing but on a handle or a button. A swipe is not one, so the page still scrolls. */
  onTap?: (point: Point, layout: Layout) => void
}

const wideWindow = '(width >= 700px)'
const watchWindow = (changed: () => void) => {
  const query = matchMedia(wideWindow)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/**
 * The drawing surface. The server writes both layouts and the stylesheet shows one. Once the figure is live only the one
 * on show stays in the page, and a window that crosses 700 px swaps them. The figure's state is outside, so it stays.
 */
export function Stage({ wide, narrow, ...drawing }: StageProps) {
  const shown = useSyncExternalStore(
    watchWindow,
    () => (matchMedia(wideWindow).matches ? 'wide' : 'narrow'),
    () => null,
  )
  const has = (name: Layout['name']) => !shown || shown === name
  return (
    <div className="figure-stage">
      {(!narrow || has('wide')) && (
        <Drawing key="wide" name="wide" {...wide} className={narrow ? 'stage-wide' : 'stage-only'} {...drawing} />
      )}
      {narrow && has('narrow') && <Drawing key="narrow" name="narrow" {...narrow} className="stage-narrow" {...drawing} />}
    </div>
  )
}

interface DrawingProps extends Pick<StageProps, 'art' | 'marks' | 'onTap'> {
  name: Layout['name']
  width?: number
  height: number
  className: string
}

function Drawing({ name, width, height, className, art, marks, onTap }: DrawingProps) {
  const { number } = useFigure()
  const box = useRef<HTMLDivElement>(null)
  const stands = useRef(false)
  // React runs a parent's layout effects after its children's when they come, and before theirs when they go.
  useLayoutEffect(() => {
    stands.current = true
    return () => {
      stands.current = false
    }
  }, [])
  const layout = useMemo(() => layoutOf(name, height, width), [name, height, width])
  const parts = useMemo(
    () => ({
      layout,
      box,
      isStanding: () => stands.current,
      toPoint: ({ clientX, clientY }: { clientX: number; clientY: number }) =>
        toDrawing(box.current!.getBoundingClientRect(), layout, clientX, clientY),
    }),
    [layout],
  )
  const tap = (event: MouseEvent) => {
    if (!(event.target as Element).closest('.handle, .handle-catch, button, label, input')) onTap!(parts.toPoint(event), layout)
  }
  return (
    <StageContext value={parts}>
      <div
        ref={box}
        className={`stage-layout ${className}`}
        style={vars({ '--stage-width': layout.width, '--stage-height': layout.height })}
        onClick={onTap && tap}
      >
        <svg
          className="stage"
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-labelledby={figureId(number, 'description')}
        >
          {art?.(layout)}
        </svg>
        {marks?.(layout)}
      </div>
    </StageContext>
  )
}

/** More SVG in drawing units, over the marks written before it. The kit's own lines use it. */
export function Over({ className = '', children }: { className?: string; children: ReactNode }) {
  const { width, height } = useStage().layout
  return (
    <svg className={`stage-over ${className}`} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {children}
    </svg>
  )
}

export interface SpotProps {
  x: number
  y: number
  width: number
  height: number
  /** A native button or radio button. */
  children: ReactNode
}

/**
 * Lays a native button or radio button over a part of the drawing, in drawing units and never under 44 px. It is
 * transparent, so draw the part itself in `art`; that way the drawing is still whole with JavaScript off.
 */
export const Spot = ({ x, y, width, height, children }: SpotProps) => (
  <div
    className="stage-area stage-spot needs-js"
    style={vars({ '--x': fmt(x + width / 2), '--y': fmt(y + height / 2), '--width': fmt(width), '--height': fmt(height) })}
  >
    {children}
  </div>
)
