import { useRef, type ReactNode } from 'react'
import { Balloon } from './Balloon'
import { useStage } from './context'
import { isOnStage, leaderPoints, pathOf, type Point, type Rect } from './geometry'
import { Label } from './Label'
import { Mark, placeVars } from './Mark'
import { useSettling } from './motion'
import { Over } from './Stage'
import { vars } from './style'

interface Common {
  n: number
  /** Ends the leader in a dot, for a target that is an area. Leave it out for an object, and end the leader at its edge. */
  area?: boolean
  /** Draws a wider line in the plate's colour under the leader, where it crosses printed squares. */
  casing?: boolean
  /** The leader lies on yellow, where the pale ink of the blueprint theme can't be seen. */
  signal?: boolean | Rect
  /** 'print' when the balloon stands on a printed plate. */
  className?: string
}

interface Fixed extends Omit<Common, 'n'> {
  /** Leave it out where nothing refers to the part by its number. The leader then ends at its name, in both layouts. */
  n?: number
  /** The middle of the balloon, or the end of the leader that has only a name, in drawing units. */
  at: Point
  /** What it points at. The leader runs level or upright, then at 45 degrees. Without it there is no leader. */
  to?: Point
  /** The part's name, printed beside the balloon in the wide layout. In the narrow one it belongs in the key. */
  name?: string
  /** Wraps the name at this many drawing units. */
  wrap?: number
  /** A printed plate that the leader runs onto. The part of the leader over it takes the plate's ink, and only that part has a casing. */
  plate?: Rect
  /** The leader lies on yellow: all of it, or the part of it in this rectangle of the drawing. */
  signal?: boolean | Rect
}

interface Beside extends Common {
  /** A target that moves. The balloon stands beside it, `offset` CSS pixels away, and changes side at the stage's edge. */
  to: Point
  offset: readonly [dx: number, dy: number]
  /** Where the leader stops, in CSS pixels from the target: the radius of the thing it points at. */
  gap?: number
  signal?: boolean
}

/** Half a balloon and the space between it and its name, in CSS pixels, and the space at the end of a leader without one. */
const BESIDE_NAME = 15
const BESIDE_LEADER = 4

/** The two edges of an outline, which is drawn half outside its shape and half inside. */
const OUTER = 1
const INNER = -1

/**
 * The part of a stage inside a rectangle of the drawing, and all the rest of it, as two clip paths. They meet at the outer
 * or at the inner edge of the rectangle's outline.
 */
function splitAt({ x, y, width, height }: Rect, stage: { width: number; height: number }, side: typeof OUTER | typeof INNER) {
  const edge = (share: number, way: 1 | -1) => `calc(${(share * 100).toFixed(2)}% + ${way * side} * var(--line-object) / 2)`
  const [left, right] = [edge(x / stage.width, -1), edge((x + width) / stage.width, 1)]
  const [top, foot] = [edge(y / stage.height, -1), edge((y + height) / stage.height, 1)]
  const corners = `${left} ${top}, ${right} ${top}, ${right} ${foot}, ${left} ${foot}`
  return { inside: `polygon(${corners})`, outside: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${corners}, ${left} ${top})` }
}

/** A numbered pointer on the drawing, keyed to a line under it, or a leader with only a name. */
export const Callout = (props: Fixed | Beside) => ('offset' in props ? <CalloutBeside {...props} /> : <CalloutAt {...props} />)

function CalloutAt({ n, at, to, name, wrap, area, casing, plate, signal, className = '' }: Fixed) {
  const { layout } = useStage()
  const isBefore = to !== undefined && to.x > at.x
  // A name on its own stands beyond the end of the leader, which can leave it level or upright.
  const isUpright = to !== undefined && Math.abs(to.y - at.y) > Math.abs(to.x - at.x)
  const beyond =
    n === undefined && isUpright
      ? { toY: to.y > at.y ? -1 : 1 }
      : { anchor: isBefore ? ('end' as const) : ('start' as const), dx: (isBefore ? -1 : 1) * (n === undefined ? BESIDE_LEADER : BESIDE_NAME) }
  return (
    <>
      {to && isOnStage(to, layout) && <Leader {...{ at, to, area, casing, plate, signal, className }} />}
      {n !== undefined && <StandingBalloon n={n} at={at} className={className} />}
      {name && (n === undefined || layout.name === 'wide') && (
        <Label at={at} {...beyond} wrap={wrap}>
          {name}
        </Label>
      )}
    </>
  )
}

/**
 * The line of a callout, its dot and its casing. Where it runs onto a plate or onto yellow it changes its ink, and it is
 * drawn once on either side of that edge: drawn twice over the same place, one ink would show round the other. The casing
 * keeps to the inside of the plate's outline, or it would cut a gap in that.
 */
function Leader({ at, to, area, casing, plate, signal, className = '' }: Fixed & { to: Point }) {
  const { layout } = useStage()
  const d = pathOf(leaderPoints(at, to))
  const under = casing && <path className="casing" d={d} />
  const line = (
    <>
      <path className="leader" d={d} />
      {area && <path className="leader-dot" d={`${pathOf([to])}h.01`} />}
    </>
  )
  const part = (clipPath: string, className: string, children: ReactNode) => (
    <div className="plate" style={{ clipPath }}>
      <Over className={className}>{children}</Over>
    </div>
  )
  if (plate) {
    // The outline is in the plate's ink.
    const { inside, outside } = splitAt(plate, layout, OUTER)
    return (
      <>
        {part(outside, className, line)}
        {under && part(splitAt(plate, layout, INNER).inside, 'print', under)}
        {part(inside, 'print', line)}
      </>
    )
  }
  if (typeof signal === 'object') {
    // The outline is in the page's ink.
    const { inside, outside } = splitAt(signal, layout, INNER)
    return (
      <>
        {under && part(outside, className, under)}
        {part(outside, className, line)}
        {part(inside, 'on-signal', line)}
      </>
    )
  }
  return (
    <Over className={signal ? `${className} on-signal` : className}>
      {under}
      {line}
    </Over>
  )
}

function CalloutBeside({ n, to, offset, gap = 0, area, casing, signal, className = '' }: Beside) {
  const { layout } = useStage()
  if (!isOnStage(to, layout)) return null
  // A balloon needs 12 px of its own beyond the offset.
  const flip = (from: number, by: number, size: number) => {
    const end = from * layout.px + by
    return end < 12 || end > size * layout.px - 12 ? -by : by
  }
  const dx = flip(to.x, offset[0], layout.width)
  const dy = flip(to.y, offset[1], layout.height)
  const start = gap / Math.hypot(dx, dy)
  const d = pathOf([
    { x: dx * start, y: dy * start },
    { x: dx, y: dy },
  ])
  return (
    <>
      <Mark at={to} width={2} height={2} className={signal ? `${className} on-signal` : className}>
        {casing && <path className="casing" d={d} />}
        <path className="leader" d={d} />
        {area && <path className="leader-dot" d="M0 0h.01" />}
      </Mark>
      <StandingBalloon n={n} at={to} dx={dx} dy={dy} className={className} />
    </>
  )
}

function StandingBalloon({ n, className, at, ...off }: { n: number; className: string; at: Point; dx?: number; dy?: number }) {
  const balloon = useRef<HTMLSpanElement>(null)
  useSettling(balloon, at)
  return (
    <span ref={balloon} className={`stage-mark ${className}`} style={vars(placeVars({ at, ...off }))} aria-hidden="true">
      <Balloon n={n} />
    </span>
  )
}
