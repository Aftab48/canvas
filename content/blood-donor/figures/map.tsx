// The invented region and what stands on it, as plain SVG. The still draws from this file on the server, so nothing here
// may use a hook or a part of the kit that does. What needs one is in parts.tsx.
import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { dotsPath, type Layout, type Point } from '@/kit/geometry'
import { vars } from '@/kit/style'
import { MAP } from '@/lib/blood'

/** The first screen of figures 1, 6 and 7. */
export const CITY = MAP.places[0]!

/** A piece of paper with the map on it: where the map's corner lies, and how many units a kilometre takes. */
export interface Sheet extends Point {
  scale: number
}

export const SHEETS: Record<Layout['name'], Sheet> = {
  narrow: { x: 5, y: 4, scale: 2.5 },
  wide: { x: 0, y: 0, scale: 4.4 },
}

export const onSheet = ({ x, y, scale }: Sheet, km: Point): Point => ({ x: x + km.x * scale, y: y + km.y * scale })
export const inKm = ({ x, y, scale }: Sheet, at: Point): Point => ({ x: (at.x - x) / scale, y: (at.y - y) / scale })

/** In km: the city, and the same outline round the middle of each town. */
const BUILT_UP = [
  'M29 50L36 43H46L54 48L55 58L49 68L38 69L30 63z',
  ...MAP.places.slice(1).map(({ x, y }) => `M${x - 5} ${y - 2}l4 -3l5 1l2 5l-4 4l-6 -1z`),
].join('')
const ROADS = 'M0 66L30 60M54 48L60 40M70 37L96 30L121 24M55 58L74 64L89 72M98 70L97 56L94 30.5'

/** Its towns and roads. */
export const Region = ({ sheet: { x, y, scale } }: { sheet: Sheet }) => (
  <path className="line-context" transform={`translate(${x} ${y}) scale(${scale})`} d={BUILT_UP + ROADS} />
)

/** What lies inside is cut off at the edge of the map, whose corners are marked. */
export function Extent({ sheet, children }: { sheet: Sheet; children?: ReactNode }) {
  const [width, height] = [MAP.widthKm * sheet.scale, MAP.heightKm * sheet.scale]
  return (
    <svg x={sheet.x} y={sheet.y} width={width} height={height}>
      <path
        className="line-detail"
        d={`M.5 8V.5H8M${width - 8} .5H${width - 0.5}V8M${width - 0.5} ${height - 8}V${height - 0.5}H${width - 8}M8 ${height - 0.5}H.5V${height - 8}`}
      />
      <g transform={`translate(${-sheet.x} ${-sheet.y})`}>{children}</g>
    </svg>
  )
}

/**
 * How a donor is drawn. `wrong`: a group this patient can't take. `out`: the right group, but ruled out or outside the
 * circle. `found`: can be asked, or is asked now. `waiting`: inside the circle and not asked. `asked`: asked, and no yes.
 */
export type Part = 'wrong' | 'out' | 'found' | 'waiting' | 'asked'

export interface Person {
  /** On the drawing. */
  at: Point
  part: Part
}

/** Radii of a ring and of a yellow disc on the map, in drawing units. */
export const SIZES: Record<Layout['name'], { ring: number; disc: number }> = {
  narrow: { ring: 4, disc: 4.6 },
  wide: { ring: 5.2, disc: 6 },
}

const circle = ({ x, y }: Point, r: number) => `M${fmt(x - r)} ${fmt(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`

/** Everybody of one kind is one path, apart from the discs, which lie over each other like coins. */
export function People({ people, ring, disc }: { people: readonly Person[]; ring: number; disc: number }) {
  const all = (part: Part) => people.filter((one) => one.part === part).map(({ at }) => at)
  const rings = (part: Part, r: number) =>
    all(part)
      .map((at) => circle(at, r))
      .join('')
  return (
    <>
      <path className="dots line-context" style={vars({ '--dot': 'var(--dot-1)' })} d={dotsPath(all('wrong'))} />
      <path className="solid line-past" d={rings('out', ring)} />
      <path className="solid line-detail" d={rings('waiting', ring)} />
      <path className="solid" d={rings('asked', disc)} />
      <path className="dots" style={vars({ '--dot': 'var(--dot-3)' })} d={dotsPath(all('asked'))} />
      {people.map(({ at, part }, i) => part === 'found' && <circle key={i} className="live" cx={fmt(at.x)} cy={fmt(at.y)} r={disc} />)}
    </>
  )
}

/** The hospital, in CSS pixels, with its exact place at 0,0. Yellow only where a reader can drag it. */
export const Pin = ({ live }: { live?: boolean }) => (
  <>
    <path className="dots" style={vars({ '--dot': 'var(--dot-3)' })} d="M0 0h.01" />
    <path d="M0 0V-14" />
    <circle className={live ? 'live' : 'solid'} cy={-26} r={11.25} />
    <path className={live ? 'on-signal' : undefined} d="M-3.5 -31v10M3.5 -31v10M-3.5 -26h7" />
  </>
)
