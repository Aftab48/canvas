import { useRef, type ReactNode } from 'react'
import { fmt } from './format'
import type { Point } from './geometry'
import { placeVars, type Place } from './Mark'
import { useSettling } from './motion'
import { vars } from './style'

export interface LabelProps extends Place {
  /** In CSS pixels at the browser's normal text size. It grows with larger text, so the words keep clear of what they name. */
  dy?: number
  /** Which side of the text stands on the point. */
  anchor?: 'start' | 'middle' | 'end'
  /** Quieter: --ink-soft, for a name beside its value or a number on a scale. */
  soft?: boolean
  /** Weight 600. */
  strong?: boolean
  /** 17 px, weight 600: for the characters of a message, not for a name. */
  large?: boolean
  /** On a yellow plate with an ink outline: the words that the last action changed. */
  live?: boolean
  /** Its place comes from useSettled, so it doesn't settle a second time. Without this it leaves its thing for a frame or two after a slow frame. */
  settled?: boolean
  /** Without the page colour behind it, for words on an object or on a map. */
  bare?: boolean
  /** Wraps at this many drawing units. Without it, only "\n" starts a new line. */
  wrap?: number
  /** 'on-signal' for words on a yellow shape, 'print' for words on a printed plate, 'print on-dark' on its dark squares. */
  className?: string
  children: ReactNode
  /** For the kit's own dimension lines, instead of `anchor`: which way the label stands from its point, -1 to 1. */
  toX?: number
  toY?: number
}

const ORIGIN: Point = { x: 0, y: 0 }
const SIDES = { start: 1, middle: 0, end: -1 }

/** Words on the drawing, 13 px on every screen. Screen readers get the figure's description instead. */
export const Label = ({
  anchor = 'middle',
  soft,
  strong,
  large,
  live,
  settled,
  bare,
  wrap,
  className = '',
  children,
  toX = SIDES[anchor],
  toY = 0,
  dy,
  ...place
}: LabelProps) => {
  const label = useRef<HTMLSpanElement>(null)
  useSettling(label, place.at ?? ORIGIN, settled)
  return (
    <span
      ref={label}
      className={[
        'stage-mark stage-label',
        soft && 'label-soft',
        strong && 'label-strong',
        large && 'label-large',
        live && 'label-live',
        bare && 'label-bare',
        wrap && 'label-wrap',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      style={vars({
        ...placeVars(place),
        // In rem, as type is. A sixteenth is exact, so at the normal size this is the same number of pixels.
        '--dy': dy === undefined ? undefined : `${fmt(dy) / 16}rem`,
        '--to-x': toX ? fmt(toX) : undefined,
        '--to-y': toY ? fmt(toY) : undefined,
        '--width': wrap,
      })}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}
