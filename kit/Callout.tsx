import { useRef } from 'react'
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
  /** 'print' when the balloon stands on a printed plate. */
  className?: string
}

interface Fixed extends Common {
  /** The middle of the balloon, in drawing units. */
  at: Point
  /** What it points at. The leader runs level or upright, then at 45 degrees. Without it there is no leader. */
  to?: Point
  /** The part's name, printed beside the balloon in the wide layout. In the narrow one it belongs in the key. */
  name?: string
  /** Wraps the name at this many drawing units. */
  wrap?: number
  /** A printed plate that the leader runs onto. The part of the leader over it takes the plate's ink. */
  plate?: Rect
}

interface Beside extends Common {
  /** A target that moves. The balloon stands beside it, `offset` CSS pixels away, and changes side at the stage's edge. */
  to: Point
  offset: readonly [dx: number, dy: number]
  /** Where the leader stops, in CSS pixels from the target: the radius of the thing it points at. */
  gap?: number
}

/** Half a balloon and the space between it and its name, in CSS pixels. */
const BESIDE_NAME = 15

/** A numbered pointer on the drawing, keyed to a line under it. */
export const Callout = (props: Fixed | Beside) => ('offset' in props ? <CalloutBeside {...props} /> : <CalloutAt {...props} />)

function CalloutAt({ n, at, to, name, wrap, area, casing, plate, className = '' }: Fixed) {
  const { layout } = useStage()
  const { width, height } = layout
  const seen = to && isOnStage(to, layout)
  const nameSide = to && to.x > at.x ? 'end' : 'start'
  const line = seen && (
    <>
      {casing && <path className="casing" d={pathOf(leaderPoints(at, to))} />}
      <path className="leader" d={pathOf(leaderPoints(at, to))} />
      {area && <path className="leader-dot" d={`${pathOf([to])}h.01`} />}
    </>
  )
  const inset = plate && [
    (plate.y / height) * 100,
    (1 - (plate.x + plate.width) / width) * 100,
    (1 - (plate.y + plate.height) / height) * 100,
    (plate.x / width) * 100,
  ]
  return (
    <>
      {line && <Over className={className}>{line}</Over>}
      {line && inset && (
        <div className="plate" style={{ clipPath: `inset(${inset.map((side) => `${side.toFixed(2)}%`).join(' ')})` }}>
          <Over className="print">{line}</Over>
        </div>
      )}
      <StandingBalloon n={n} at={at} className={className} />
      {name && layout.name === 'wide' && (
        <Label at={at} dx={nameSide === 'end' ? -BESIDE_NAME : BESIDE_NAME} anchor={nameSide} wrap={wrap}>
          {name}
        </Label>
      )}
    </>
  )
}

function CalloutBeside({ n, to, offset, gap = 0, area, casing, className = '' }: Beside) {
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
      <Mark at={to} width={2} height={2} className={className}>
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
