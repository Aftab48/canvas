import type { ReactNode } from 'react'
import { fmt } from './format'
import { placeVars, type Place } from './Mark'
import { vars } from './style'

export interface LabelProps extends Place {
  /** Which side of the text stands on the point. */
  anchor?: 'start' | 'middle' | 'end'
  /** Quieter: --ink-soft, for a name beside its value or a number on a scale. */
  soft?: boolean
  /** Weight 600. */
  strong?: boolean
  /** Without the page colour behind it, for words on an object or on a map. */
  bare?: boolean
  /** Wraps at this many drawing units. Without it, only "\n" starts a new line. */
  wrap?: number
  /** 'on-signal' for words on yellow, 'print' for words on a printed plate. */
  className?: string
  children: ReactNode
  /** For the kit's own dimension lines, instead of `anchor`: which way the label stands from its point, -1 to 1. */
  toX?: number
  toY?: number
}

const SIDES = { start: 1, middle: 0, end: -1 }

/** Words on the drawing, 13 px on every screen. Screen readers get the figure's description instead. */
export const Label = ({
  anchor = 'middle',
  soft,
  strong,
  bare,
  wrap,
  className = '',
  children,
  toX = SIDES[anchor],
  toY = 0,
  ...place
}: LabelProps) => (
  <span
    className={[
      'stage-mark stage-label',
      soft && 'label-soft',
      strong && 'label-strong',
      bare && 'label-bare',
      wrap && 'label-wrap',
      className,
    ]
      .filter(Boolean)
      .join(' ')}
    style={vars({
      ...placeVars(place),
      '--to-x': toX ? fmt(toX) : undefined,
      '--to-y': toY ? fmt(toY) : undefined,
      '--width': wrap,
    })}
    aria-hidden="true"
  >
    {children}
  </span>
)
