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
export function Extent({ sheet: { x, y, scale }, children }: { sheet: Sheet; children?: ReactNode }) {
  const [width, height] = [fmt(MAP.widthKm * scale), fmt(MAP.heightKm * scale)]
  const [left, top, right, foot] = [x + 0.5, y + 0.5, x + width - 0.5, y + height - 0.5]
  return (
    <svg x={x} y={y} width={width} height={height} viewBox={`${x} ${y} ${width} ${height}`}>
      <path
        className="line-detail"
        d={`M${left} ${top + 8}v-8h8M${right - 8} ${top}h8v8M${right} ${foot - 8}v8h-8M${left + 8} ${foot}h-8v-8`}
      />
      {children}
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

/** Radii of a ring and of a yellow disc on the map, in drawing units. Four dashes go round the small ring and five round the large. */
export const SIZES: Record<Layout['name'], { ring: number; disc: number }> = {
  narrow: { ring: 4.46, disc: 4.6 },
  wide: { ring: 5.57, disc: 6 },
}

const circle = ({ x, y }: Point, r: number) => `M${fmt(x - r)} ${fmt(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
/** One person's ring in a path of figure 5, where whoever can be asked has a heavier outline than anybody on the map. */
export { circle as ringPath }

/**
 * Sorts discs into layers in which none touches another, each above every earlier one that it overlaps. A layer can then be
 * one path, and the discs still lie over each other like coins. One element for each of up to 154 made a drag too slow.
 */
export function layersOf(discs: readonly Point[], r: number) {
  const layers: Point[][] = []
  for (const disc of discs) {
    const under = layers.findLastIndex((layer) => layer.some(({ x, y }) => Math.hypot(x - disc.x, y - disc.y) < 2 * r + 2))
    ;(layers[under + 1] ??= []).push(disc)
  }
  return layers
}

/** A few paths, however many people there are. */
export function People({ people, ring, disc }: { people: readonly Person[]; ring: number; disc: number }) {
  const all = (part: Part) => people.filter((one) => one.part === part).map(({ at }) => at)
  const outlines = (discs: readonly Point[], r: number) => discs.map((at) => circle(at, r)).join('')
  return (
    <>
      <path className="dots line-context" style={vars({ '--dot': 'var(--dot-1)' })} d={dotsPath(all('wrong'))} />
      <path className="solid line-past" d={outlines(all('out'), ring)} />
      <path className="solid line-detail" d={outlines(all('waiting'), ring)} />
      <path className="solid" d={outlines(all('asked'), disc)} />
      <path className="dots" style={vars({ '--dot': 'var(--dot-3)' })} d={dotsPath(all('asked'))} />
      {layersOf(all('found'), disc).map((layer, i) => (
        <path key={i} className="live" d={outlines(layer, disc)} />
      ))}
    </>
  )
}

/**
 * The stem of the pin and the dot at its exact place, which is 0,0. They have a thin edge in the page's colour, or they would
 * be lost over yellow discs in the blueprint theme. The stem goes on behind the head, which grows a little while it is held.
 */
export const PinStem = () => (
  <>
    <path className="casing" style={vars({ strokeWidth: 'var(--line-ring)' })} d="M0 0V-14" />
    <path className="casing dots" d="M0 0h.01" />
    <path className="dots" style={vars({ '--dot': 'var(--dot-3)' })} d="M0 0h.01" />
    <path d="M0 0V-16" />
  </>
)

/** Yellow only where a reader can drag it. */
export const PinHead = ({ live }: { live?: boolean }) => (
  <>
    <circle className={live ? 'live' : 'solid'} cy={-26} r={11.25} />
    <path className={live ? 'on-signal' : undefined} d="M-3.5 -31v10M3.5 -31v10M-3.5 -26h7" />
  </>
)

/** The hospital, in CSS pixels. */
export const Pin = ({ live }: { live?: boolean }) => (
  <>
    <PinStem />
    <PinHead live={live} />
  </>
)
