import { useRef, type ReactNode, type Ref } from 'react'
import { fmt } from './format'
import { degrees, pathOf, type Point } from './geometry'
import { useSettling } from './motion'
import { vars } from './style'

/** Where something that keeps its size in pixels stands. `dx` and `dy` move it off its point, in CSS pixels. */
export interface Place {
  at?: Point
  dx?: number
  dy?: number
}

/** A bare 0 would spoil the calc() it ends up in, so every offset that is given has its unit. */
const px = (offset?: number) => (offset === undefined ? undefined : `${fmt(offset)}px`)

export const placeVars = ({ at, dx, dy }: Place) =>
  ({ '--x': at && fmt(at.x), '--y': at && fmt(at.y), '--dx': px(dx), '--dy': px(dy) }) as const

export interface MarkProps extends Place {
  width: number
  height: number
  /** Read width and height as drawing units, so that the mark grows with the drawing. Lines keep their weight. */
  units?: boolean
  /** Degrees, clockwise. */
  turn?: number
  className?: string
  /** Shapes and lines, and a <text> for a letter: 13 px, in the middle of its x and y. */
  children: ReactNode
}

/**
 * A small drawing around the point 0,0, for a symbol that keeps its size on every screen: a satellite, a pin, a tick.
 * With `at` it stands on the stage. Without, it stands in a line of text or in the key.
 */
export const Mark = (props: MarkProps) => (props.at ? <StandingMark {...props} at={props.at} /> : <Drawn {...props} />)

function StandingMark(props: MarkProps & { at: Point }) {
  const mark = useRef<SVGSVGElement>(null)
  useSettling(mark, props.at)
  return <Drawn {...props} ref={mark} />
}

const Drawn = ({ width, height, units, turn, className = '', children, ref, ...place }: MarkProps & { ref?: Ref<SVGSVGElement> }) => (
  <svg
    ref={ref}
    className={`mark ${place.at ? 'stage-mark ' : ''}${units ? 'mark-units ' : ''}${className}`}
    viewBox={`${-width / 2} ${-height / 2} ${width} ${height}`}
    {...(!units && { width, height })}
    style={vars({ ...placeVars(place), ...(units && { '--width': width }), rotate: turn ? `${turn}deg` : undefined })}
    aria-hidden="true"
  >
    {children}
  </svg>
)

export interface SignProps extends Place {
  /** 10 on or beside an object, 12 alone on a line or in a margin, 24 across a whole area. */
  size?: number
  /** Draws a wider line in the page's colour underneath, for a sign over printed squares or on hatching. */
  casing?: boolean
  className?: string
}

/** One or two strokes, in the order the pen makes them, in a square of 10. A sign that comes is drawn. */
const sign = (strokes: readonly (readonly (readonly [number, number])[])[], kind: string) =>
  function Sign({ size = 10, casing, className = '', ...place }: SignProps) {
    // The strokes are worked out at their size. A group with a scale would spoil the dashes that draw them.
    const paths = strokes.map((points) => pathOf(points.map(([x, y]) => ({ x: (x * size) / 10, y: (y * size) / 10 }))))
    return (
      <Mark width={size} height={size} className={`${kind} ${className}`} {...place}>
        {casing && <path className="casing" d={paths.join('')} />}
        {paths.map((path) => (
          <path key={path} className="drawn" pathLength={1} d={path} />
        ))}
      </Mark>
    )
  }

/** It worked. */
export const Tick = sign([[[-4.5, 0.5], [-1.5, 4], [4.5, -4]]], 'pass')
/** It failed, was refused, or was lost. */
export const Cross = sign([[[-4, -4], [4, 4]], [[4, -4], [-4, 4]]], 'fault')

/** The open arrowhead: two strokes of 6 px, with its point at `at`, on a line that comes from `from`. */
export const Arrowhead = ({ at, from, className = 'line-detail' }: { at: Point; from: Point; className?: string }) => (
  <Mark at={at} width={12} height={12} turn={fmt(degrees(from, at))} className={className}>
    <path d="M-4.24 -4.24L0 0L-4.24 4.24" />
  </Mark>
)

export interface DiscProps {
  size?: number
  /** Move it off the handle's point, in CSS pixels, as `dx` and `dy` of the handle's `look` do with the focus ring. */
  dx?: number
  dy?: number
  children?: ReactNode
}

/** The yellow disc that says "you can drag this". Its children are a glyph around 0,0, drawn in the ink for yellow. */
export const Disc = ({ size = 24, dx = 0, dy = 0, children }: DiscProps) => (
  <Mark width={size} height={size}>
    {/* The yellow is a plate of its own, and its outline is on the one before it. */}
    <circle className="live" stroke="none" cx={dx} cy={dy} r={size / 2 - 0.75} />
    <circle cx={dx} cy={dy} r={size / 2 - 0.75} />
    <g className="on-signal" transform={dx || dy ? `translate(${dx} ${dy})` : undefined}>
      {children}
    </g>
  </Mark>
)
