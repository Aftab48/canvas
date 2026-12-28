import { memo } from 'react'
import { fmt } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { markers as markersOf, type AboMarker, type BloodGroup, type Marker } from '@/lib/blood'

// Figure 3's red cells, seen from above, with the markers on their rims and the antibodies that fit those markers. No
// colour stands for blood, and a cell under attack is hatched in ink for the same reason.

/** The size of a cell and of what is on it: a radius in drawing units, and the scale of the shapes below. */
export interface CellSize {
  radius: number
  scale: number
}

/** The places on a rim, in degrees clockwise from the top. Every group but O negative shares six out evenly. */
const RIM = [0, 60, 120, 180, 240, 300]

/** Standing on the rim, which is at 0. They start a little lower, so that the cell covers their foot. */
const MARKERS: Record<Marker, string> = {
  A: 'M-6.5 2L0 -11L6.5 2z',
  B: 'M-5 2V-10H5V2z',
  D: 'M0 2V-3M-5 -8a5 5 0 1 0 10 0a5 5 0 1 0 -10 0',
}

/** An open socket with a stem under it. */
const ANTIBODIES: Record<Marker, string> = {
  A: 'M-9 -4L0 11L9 -4M0 11V26',
  B: 'M-8 -2V11H8V-2M0 11V26',
  // Three strokes from where they meet, because this one is only ever drawn dashed. Each side of the socket is under 14 px at
  // every scale, or a third dash would begin there and leave a speck at the tip.
  D: 'M0 7A6.6 6.6 0 0 1 -6.6 0.4M0 7A6.6 6.6 0 0 0 6.6 0.4M0 7V25',
}
/** The middle of all three. */
const MIDDLE = 11

/** How far off the rim the 0 of an antibody stands once it holds its marker: close, and clear of it on every side. */
const HOLD: Record<AboMarker, number> = { A: 5, B: 3 }
/** Where it comes from after a pick, further out along the same line. */
const APPROACH = 10

const circle = (r: number, way = 0) => `M${-r} 0a${r} ${r} 0 1 ${way} ${2 * r} 0a${r} ${r} 0 1 ${way} ${-2 * r} 0z`

const markerAt = (markers: readonly Marker[], i: number) => markers[i % markers.length]!

interface CellProps {
  at: Point
  size: CellSize
  /** Whose cell it is. */
  group: BloodGroup
}

/** In `art`: one red cell with its dimple. A pick changes one person's group, and the other person's cells aren't drawn again. */
export const Cell = memo(function Cell({ at, size: { radius, scale }, group }: CellProps) {
  const markers = markersOf(group)
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      {markers.length > 0 &&
        RIM.map((turn, i) => (
          <path
            key={turn}
            className="solid"
            transform={`rotate(${turn}) translate(0 ${-radius}) scale(${scale})`}
            d={MARKERS[markerAt(markers, i)]}
          />
        ))}
      <circle className="solid" r={radius} />
      <circle className="line-detail" r={dimple(radius)} />
    </g>
  )
})

const dimple = (radius: number) => fmt(radius * 0.42)

/** In `art`: an antibody by its middle. One that isn't in the plasma yet is dashed. */
export const Antibody = ({ marker, at, turn = 0, scale, later }: { marker: Marker; at: Point; turn?: number; scale: number; later?: boolean }) => (
  <path
    className={later ? 'line-past' : undefined}
    transform={`translate(${at.x} ${at.y}) rotate(${turn}) scale(${scale}) translate(0 ${-MIDDLE})`}
    d={ANTIBODIES[marker]}
  />
)

interface AttackProps {
  cells: readonly Point[]
  size: CellSize
  markers: readonly Marker[]
  attacked: readonly AboMarker[]
  /** How many picks the reader has made. The antibodies close in after each one. */
  picks: number
}

/** In `art`: hatching over cells under attack, and an antibody on every marker that one fits. The crosses go in `marks`. */
export function Attack({ cells, size: { radius, scale }, markers, attacked, picks }: AttackProps) {
  // Always here, so that it has seen the pick before. It lags behind a new one by less and less.
  const { seen } = useSettled({ seen: picks })
  const off = APPROACH * Math.min(picks - seen, 1)
  if (!attacked.length) return null
  const held = RIM.flatMap((turn, i) => {
    const marker = attacked.find((one) => one === markerAt(markers, i))
    return marker ? [{ turn, marker }] : []
  })
  return (
    <>
      <Hatch name="attacked" kind="ink">
        {/* All but the dimple, where the cross stands. */}
        {cells.map(({ x, y }) => (
          <path key={x} transform={`translate(${x} ${y})`} d={circle(radius) + circle(dimple(radius), 1)} />
        ))}
      </Hatch>
      {cells.flatMap(({ x, y }) =>
        held.map(({ turn, marker }) => (
          <path
            key={`${x} ${turn}`}
            transform={`translate(${x} ${y}) rotate(${turn}) translate(0 ${fmt(-radius - scale * HOLD[marker] - off)}) scale(${scale} ${-scale})`}
            d={ANTIBODIES[marker]}
          />
        )),
      )}
    </>
  )
}

/** In the key: a marker as a cell carries it. */
export const MarkerMark = ({ marker }: { marker: Marker }) => (
  <Mark width={14} height={10}>
    <path transform="translate(0 5)" d={MARKERS[marker]} />
  </Mark>
)

/** In the key: an antibody with a shorter stem than on the drawing, so that it fits the line. */
export const AntibodyMark = ({ later }: { later?: boolean }) => (
  <Mark width={14} height={10}>
    {later ? (
      <path className="line-past" d="M0 -2A7 7 0 0 1 -7 -9M0 -2A7 7 0 0 0 7 -9M0 -2V9" />
    ) : (
      <path d="M-6 -9L0 1L6 -9M0 1V9" />
    )}
  </Mark>
)
