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

/**
 * The site's one phone, seen from the front and twice as tall as it is wide. From 100 units across it has a screen, a
 * camera and a side button; from 48 the body is the screen and it keeps the camera; under that it is only a body.
 * Children are drawn on the screen, around the phone's middle.
 */
export function Phone({ x, y, width, way = 'subject', children }: ObjectProps & { width: number; children?: ReactNode }) {
  const { outline, inside } = ways[way]
  const isLarge = width >= 100
  return (
    <g transform={moveTo(x, y)}>
      {isLarge && (
        <path className={way === 'context' || way === 'past' ? 'line-context' : undefined} d={`M${fmt(width / 2 + 1.5)} ${fmt(-width / 2)}V${fmt(-0.28 * width)}`} />
      )}
      <rect className={outline} x={fmt(-width / 2)} y={-width} width={width} height={width * 2} rx={fmt(width / 10)} />
      {isLarge && <rect className={inside} {...phoneScreen(width)} />}
      {children}
      {width >= 48 && <circle className={inside} cy={fmt(-0.88 * width)} r={fmt(Math.max(width / 50, 1.5))} />}
    </g>
  )
}
