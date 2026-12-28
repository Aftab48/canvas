import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useStage } from './context'
import { fmt } from './format'
import {
  clamp,
  constrain,
  keyTarget,
  nearest,
  reachOnStage,
  wayFrom,
  type Bounds,
  type Box,
  type Layout,
  type Move,
  type Point,
  type Rect,
} from './geometry'
import { atOnce } from './hand'
import { Disc } from './Mark'
import { useSettling } from './motion'
import { vars } from './style'

/** How a handle came to its new place. */
export interface How {
  /** A key press is a single call, with phase 'end'. A tap is a start and an end at the same point. */
  phase: 'start' | 'move' | 'end'
  by: 'pointer' | 'key'
  /** Every point since the last call, however fast the pointer went, inside the handle's limits. A key gives two: from and to. */
  path: Point[]
  /** The place's number in the list, for a handle with stops. */
  stop: number
  /** For a handle with stops: where the finger is, between them. */
  loose: Point
}

export type { Box }

export interface HandleProps {
  /** A noun without an article: "Coin", "Satellite A". */
  name: string
  /** What a screen reader says for where it is: "Column 28, row 18". */
  value: string
  /** Where the figure's state puts it. A handle never moves by itself. */
  at: Point
  /** One of three ways. A free handle needs no bounds, or only one of the two, if it may go as far as the stage shows it whole. */
  move: Move | (Omit<Extract<Move, { kind: 'free' }>, 'bounds'> & { bounds?: Partial<Bounds> })
  /** Where the reader wants it. The figure decides what to do with that and passes the result back in `at`. */
  onMove: (target: Point, how: How) => void
  /** Keys that mean something else here. Return a point to go there, null to do nothing, or undefined for the usual keys. */
  onKey?: (event: KeyboardEvent) => Point | null | undefined
  /** What it looks like, in CSS pixels around 0,0. A yellow disc if left out. Pass null when `art` draws it. */
  children?: ReactNode
  /** The size of what it looks like, which the focus ring goes round. 24 px across if left out. */
  look?: Box & { square?: boolean }
  /** What a finger can hold, if that is more than the look. Never under 44 px. */
  touch?: Box
  /** Where it stood at first. A dashed outline stays there once it has moved, until Reset. */
  home?: Point
  /** A part of the drawing where a press, a sideways rub or a tap brings the handle to the finger. */
  catches?: Rect
  /** A higher number is painted on top. Tab order stays the order in which the handles are written. */
  order?: number
  /** 'print' for a handle that lies on a printed plate. */
  className?: string
}

/** How far a finger goes sideways, in CSS pixels, before it is a rub and not the start of a scroll. */
const RUB = 6

const size = (n: number, units?: boolean) => (units ? `calc(${fmt(n)} / var(--stage-width) * 100cqi)` : `${fmt(n)}px`)

/**
 * Anything the reader drags. It is the only thing that keeps a finger from scrolling the page. The part that takes the
 * focus is a transparent box over the drawing with the role of a slider, so the picture under it stays without JavaScript.
 */
export function Handle({
  name,
  value,
  at,
  move: wanted,
  onMove,
  onKey,
  children,
  look = { width: 24, height: 24 },
  touch = look,
  home,
  catches,
  order,
  className = '',
}: HandleProps) {
  const { layout, toPoint } = useStage()
  const stand = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const drag = useRef<{ pointer: number; dx: number; dy: number; last: Point } | null>(null)
  const rub = useRef<{ pointer: number; clientX: number; clientY: number } | null>(null)
  const [held, setHeld] = useState(false)
  /** With stops, the handle follows the finger between them and settles when it is let go. */
  const [loose, setLoose] = useState<Point | null>(null)
  /** As far as the stage shows its touch area and its focus ring whole. */
  const reach = reachOnStage(layout, look, touch)
  const move: Move = wanted.kind === 'free' ? { ...wanted, bounds: { ...reach, ...wanted.bounds } } : wanted
  const hasStops = move.kind === 'stops'
  const place = loose ?? at
  const way = wayFrom(move, at)
  useSettling(stand, place)
  /** From the handle's point to the middle of its touch area, in drawing units. */
  const unit = touch.units ? 1 : layout.px
  const grab = { x: (touch.dx ?? 0) / unit, y: (touch.dy ?? 0) / unit }
  /** Between stops the finger may go anywhere in that reach, and to a stop that lies beyond it. */
  const onStage = (point: Point) => {
    const on = (axis: 'x' | 'y') => {
      const places = [...reach[axis], ...(hasStops ? move.stops.map((stop) => stop[axis]) : [])]
      return clamp(point[axis], Math.min(...places), Math.max(...places))
    }
    return { x: on('x'), y: on('y') }
  }

  if (process.env.NODE_ENV !== 'production') warnNearEdge(name, move, at, layout, reach, grab)

  function send(phase: How['phase'], by: How['by'], points: Point[]) {
    const path = points.map((point) => (hasStops ? onStage(point) : constrain(move, point, at)))
    const last = path.at(-1)!
    const target = constrain(move, last, at)
    onMove(target, { phase, by, path, stop: hasStops ? nearest(move.stops, target) : -1, loose: last })
  }

  function hold(event: { pointerId: number }, start: Point, dx: number, dy: number) {
    grip.current!.setPointerCapture(event.pointerId)
    drag.current = { pointer: event.pointerId, dx, dy, last: start }
    setHeld(true)
    if (hasStops) setLoose(start)
    send('start', 'pointer', [start])
  }

  function follow(event: PointerEvent) {
    const { current } = drag
    if (current?.pointer !== event.pointerId) return
    // Nothing is pressed, so its release has got lost, which can happen outside the window.
    if (event.buttons === 0) return letGo(event)
    const passed = event.nativeEvent.getCoalescedEvents?.() ?? []
    const points = (passed.length > 0 ? passed : [event]).map((one) => {
      const { x, y } = toPoint(one)
      return { x: x + current.dx, y: y + current.dy }
    })
    current.last = points.at(-1)!
    // Left to itself, React would draw this after the next frame. A drag has to show in this one.
    atOnce(() => {
      if (hasStops) setLoose(onStage(current.last))
      send('move', 'pointer', points)
    })
  }

  function letGo(event: PointerEvent) {
    const { current } = drag
    if (current?.pointer !== event.pointerId) return
    drag.current = null
    setHeld(false)
    setLoose(null)
    send('end', 'pointer', [current.last])
  }

  function press(event: PointerEvent) {
    // Any finger will do, because another one may be resting on the page.
    if (drag.current || event.button !== 0) return
    const { x, y } = toPoint(event)
    hold(event, at, at.x - x, at.y - y)
  }

  function pressKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const own = onKey?.(event)
    const target = own === undefined ? keyTarget(move, at, event.key, event.shiftKey) : own
    if (target === undefined) return
    event.preventDefault()
    if (!target || (target.x === at.x && target.y === at.y)) return
    // A handle with stops settles into the next one, as it does when a finger lets it go.
    if (hasStops) send('end', 'key', [at, target])
    else atOnce(() => send('end', 'key', [at, target]))
  }

  /** From a press on the drawing around it. */
  function summon(event: { pointerId: number; clientX: number; clientY: number }) {
    grip.current!.focus({ preventScroll: true })
    hold(event, toPoint(event), 0, 0)
  }

  const area = catches && (
    <div
      className="stage-area handle-catch needs-js"
      style={vars({
        '--x': fmt(catches.x + catches.width / 2),
        '--y': fmt(catches.y + catches.height / 2),
        '--width': fmt(catches.width),
        '--height': fmt(catches.height),
      })}
      // The press would take the focus away from the handle again.
      onMouseDown={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (drag.current || rub.current || event.button !== 0) return
        // A finger or a pen may be about to scroll, so wait and see which way it goes.
        if (event.pointerType === 'mouse') summon(event)
        else rub.current = { pointer: event.pointerId, clientX: event.clientX, clientY: event.clientY }
      }}
      onPointerMove={(event) => {
        const { current } = rub
        if (current?.pointer !== event.pointerId) return
        const across = Math.abs(event.clientX - current.clientX)
        if (across < RUB || across < Math.abs(event.clientY - current.clientY)) return
        rub.current = null
        summon({ ...current, pointerId: current.pointer })
        follow(event)
      }}
      onPointerUp={(event) => {
        const { current } = rub
        rub.current = null
        if (current?.pointer !== event.pointerId) return
        grip.current!.focus({ preventScroll: true })
        const point = toPoint(event)
        send('start', 'pointer', [point])
        send('end', 'pointer', [point])
      }}
      onPointerCancel={() => (rub.current = null)}
    />
  )

  const [least, most, now] =
    move.kind === 'stops'
      ? [1, move.stops.length, nearest(move.stops, at) + 1]
      : move.kind === 'line'
        ? // From the end that Home goes to, so that the number grows with the value on a line that climbs the page too.
          [0, Math.abs(move.to - move.from), Math.abs(at[move.axis] - move.from)]
        : [...move.bounds.x, at.x]
  const corner = look.square ? '0px' : '50%'

  return (
    <>
      {home && (home.x !== at.x || home.y !== at.y) && (
        <svg
          className={`mark stage-mark ${className}`}
          style={vars({
            '--x': fmt(home.x),
            '--y': fmt(home.y),
            '--dx': size(look.dx ?? 0, look.units),
            '--dy': size(look.dy ?? 0, look.units),
            inlineSize: size(look.width, look.units),
            blockSize: size(look.height, look.units),
          })}
          aria-hidden="true"
        >
          <rect className="line-past" width="100%" height="100%" rx={look.square ? 0 : '50%'} />
        </svg>
      )}
      {area}
      <div
        ref={stand}
        className={`handle-place ${className}`}
        data-held={held || undefined}
        style={vars({ '--x': fmt(place.x), '--y': fmt(place.y), zIndex: order })}
      >
        {children !== null && (
          <span className="handle-look" style={vars({ '--way-x': fmt(way.x), '--way-y': fmt(way.y) })} aria-hidden="true">
            {children ?? <Disc dx={look.dx} dy={look.dy} />}
          </span>
        )}
        <div
          ref={grip}
          className="handle needs-js"
          role="slider"
          tabIndex={0}
          aria-label={name}
          aria-valuetext={value}
          aria-valuemin={fmt(least)}
          aria-valuemax={fmt(most)}
          aria-valuenow={fmt(now)}
          aria-orientation={move.kind === 'line' && move.axis === 'y' ? 'vertical' : undefined}
          style={vars({
            '--width': size(touch.width, touch.units),
            '--height': size(touch.height, touch.units),
            '--dx': size(touch.dx ?? 0, touch.units),
            '--dy': size(touch.dy ?? 0, touch.units),
            '--look-width': size(look.width, look.units),
            '--look-height': size(look.height, look.units),
            '--look-dx': size(look.dx ?? 0, look.units),
            '--look-dy': size(look.dy ?? 0, look.units),
            '--corner': corner,
          })}
          // What the browser does by itself with a press is to select the words around the figure as the mouse moves, and to drag
          // that selection away the next time. Safari then never says that the button went up. Only the focus is wanted.
          onMouseDown={(event) => {
            event.preventDefault()
            event.currentTarget.focus({ preventScroll: true })
          }}
          onPointerDown={press}
          onPointerMove={follow}
          // After a release, and also when the browser takes the pointer away.
          onLostPointerCapture={letGo}
          onKeyDown={pressKey}
        />
      </div>
    </>
  )
}

const warned = new Set<string>()

/** Development only: the stage's edge would cut off the touch area or the focus ring of a handle that can go too near it. */
function warnNearEdge(name: string, move: Move, at: Point, { name: layout }: Layout, reach: Bounds, grab: Point) {
  const furthest =
    move.kind === 'stops'
      ? move.stops
      : move.kind === 'line'
        ? [move.from, move.to].map((end) => ({ ...at, [move.axis]: end }))
        : [0, 1].map((i) => ({ x: move.bounds.x[i]!, y: move.bounds.y[i]! }))
  const isOut = (value: number, [least, most]: readonly [number, number]) => value < least - 0.5 || value > most + 0.5
  const near = furthest.find(({ x, y }) => isOut(x, reach.x) || isOut(y, reach.y))
  const key = `${layout} ${name}`
  if (!near || warned.has(key)) return
  warned.add(key)
  const between = (ends: readonly [number, number]) => ends.map(fmt).join(' to ')
  console.warn(
    `The middle of the touch area of the handle "${name}" can go to ${fmt(near.x + grab.x)}, ${fmt(near.y + grab.y)}, and the edge of its ${layout} drawing would cut it or its focus ring off. Keep the handle's point to ${between(reach.x)} across and ${between(reach.y)} down.`,
  )
}
