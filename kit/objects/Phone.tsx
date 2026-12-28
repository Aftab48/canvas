import type { ReactNode } from 'react'
import { fmt } from '../format'
import { moveTo, ways, type ObjectProps } from './ways'

/** The screen of a phone this wide, measured from the phone's middle: for a clip path, or to place what it shows. */
export const phoneScreen = (width: number) => ({
  x: fmt(-0.45 * width),
  y: fmt(-0.95 * width),
  width: fmt(0.9 * width),
  height: fmt(1.9 * width),
  rx: fmt(0.06 * width),
})

export interface PhoneProps extends ObjectProps {
  width: number
  /** The screen is yellow, for what has just come in. Lines and words that you draw on it take `on-signal`. */
  lit?: boolean
  /** Drawn on the screen, around the phone's middle. */
  children?: ReactNode
}

/**
 * The site's one phone, seen from the front and twice as tall as it is wide. From 100 units across it has a screen, a
 * camera and a side button; from 48 the body is the screen and it keeps the camera; under that it is only a body.
 */
export function Phone({ x, y, width, way = 'subject', lit, children }: PhoneProps) {
  const isLarge = width >= 100
  /** The screen, which on a small phone is the body too. */
  const { outline, inside } = ways[lit ? 'live' : way]
  const body = isLarge ? ways[way].outline : outline
  return (
    <g transform={moveTo(x, y)}>
      {isLarge && (
        <path className={way === 'context' || way === 'past' ? 'line-context' : undefined} d={`M${fmt(width / 2 + 1.5)} ${fmt(-width / 2)}V${fmt(-0.28 * width)}`} />
      )}
      <rect className={body} x={fmt(-width / 2)} y={-width} width={width} height={width * 2} rx={fmt(width / 10)} />
      {isLarge && <rect className={lit ? 'live line-detail' : ways[way].inside} {...phoneScreen(width)} />}
      {children}
      {/* Filled like the surface it is in, so that nothing on the screen runs through it. A phone that is past has no surface. */}
      {width >= 48 && (
        <circle className={outline === 'line-past' ? inside : `${outline} ${inside}`} cy={fmt(-0.88 * width)} r={fmt(Math.max(width / 50, 1.5))} />
      )}
    </g>
  )
}
