import { Fragment } from 'react'
import { Dimension } from '@/kit/Dimension'
import { duration } from '@/kit/format'
import { along, nearest, pathOf, type Layout, type Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Disc } from '@/kit/Mark'
import { breakStrokes } from '@/kit/objects/breakStrokes'
import { BREAKS, HOPS, type BreakHop, type BreakKind, type Step, type waitsBy } from '@/lib/upi'
import type { upiPaymentFigure5 } from '@/strings/en'
import { AddressBook, bankWall } from './objects'
import { routeOf, type Places } from './places'

type Words = typeof upiPaymentFigure5

/** How far along its way each hop is broken. The two on the line of the shop's bank stand far enough apart for a finger. */
const SHARE: Record<BreakHop, number> = { accountReply: 0.4, debitReply: 0.4, creditRequest: 0.2, creditReply: 0.2, payResult: 0.5 }

/** The way of a hop that can be broken: where it starts, where the break is and where it would have ended. */
export function brokenWay(places: Places, hop: BreakHop): [from: Point, at: Point, to: Point] {
  const [from, to] = routeOf(places, HOPS[hop])
  return [from, along([from, to], SHARE[hop]), to]
}

/** A point some way ahead of another in the direction from `from` to `to`, and some way to its left. */
function beside(point: Point, [from, , to]: [Point, Point, Point], ahead: number, aside: number): Point {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const [x, y] = [(to.x - from.x) / length, (to.y - from.y) / length]
  return { x: point.x + x * ahead + y * aside, y: point.y + y * ahead - x * aside }
}

/** The marker's glyph: a cross for a refusal, two strokes for silence. */
export const breakGlyph: Record<BreakKind, string> = { fail: 'M-4 -4L4 4M4 -4L-4 4', stall: breakStrokes }

interface BreakArtProps {
  places: Places
  hop: BreakHop
  /** 'ok' while a payment is on its way and hasn't got as far as the break. */
  outcome: Step['outcome']
}

/**
 * In `art`, over the map: a tick at each of the other places where a hop can be broken, and what the break does. Where a
 * party says no, the party is hatched. Where nothing arrives, the part of the line that it never crossed is, with an edge
 * along each side, because on a line that leans the way the hatching does the strokes alone look like loose slashes.
 */
export function BreakArt({ places, hop, outcome }: BreakArtProps) {
  const { scale, parties, book } = places
  const way = brokenWay(places, hop)
  const [, at, to] = way
  const sender = HOPS[hop].from
  const half = 5 * scale
  // Longer than the hatching is wide, because one of them can stand in it.
  const tick = 7 * scale
  const side = (aside: number): [Point, Point] => [beside(at, way, 0, aside), beside(to, way, -4, aside)]
  const [[a, b], [d, c]] = [side(half), side(-half)]
  return (
    <>
      {outcome === 'refused' && (
        <>
          <Hatch name="refused" scale={scale}>
            <path transform={`translate(${parties[sender].x} ${parties[sender].y}) scale(${scale})`} d={bankWall} />
          </Hatch>
          {/* It stands in front of its bank, and the hatching belongs to the bank. */}
          {sender === 'shopApp' && <AddressBook {...book} scale={scale} />}
        </>
      )}
      {outcome === 'silent' && (
        <>
          <Hatch name="silent" close>
            <path d={`${pathOf([a, b, c, d])}Z`} />
          </Hatch>
          <path className="line-detail fault" d={pathOf([a, b]) + pathOf([d, c])} />
        </>
      )}
      <path
        className="line-detail"
        d={BREAKS.filter((one) => one !== hop)
          .map((one) => {
            const other = brokenWay(places, one)
            return pathOf([beside(other[1], other, 0, tick), beside(other[1], other, 0, -tick)])
          })
          .join('')}
      />
    </>
  )
}

interface MarkerProps {
  places: Places
  hop: BreakHop
  kind: BreakKind
  onPick: (hop: BreakHop) => void
  words: Words
}

/** In `marks`: the break itself, which goes from one hop to another. */
export const BreakMarker = ({ places, hop, kind, onPick, words }: MarkerProps) => (
  <Handle
    name={words.handle}
    value={words.stops[hop]}
    at={brokenWay(places, hop)[1]}
    move={{ kind: 'stops', stops: BREAKS.map((one) => brokenWay(places, one)[1]) }}
    onMove={(_, { stop }) => onPick(BREAKS[stop]!)}
  >
    <Disc>
      <path d={breakGlyph[kind]} />
    </Disc>
  </Handle>
)

/** The hop whose break a tap means, or null for a tap that isn't within a finger's width of any. */
export function breakUnder(places: Places, layout: Layout, point: Point): BreakHop | null {
  const stops = BREAKS.map((one) => brokenWay(places, one)[1])
  const i = nearest(stops, point)
  return Math.hypot(stops[i]!.x - point.x, stops[i]!.y - point.y) * layout.px <= 24 ? BREAKS[i]! : null
}

/** The block of waits: where its words and its lines start, and how many units a second takes. A minute has its own scale. */
const WAITS = {
  narrow: { x: 16, heading: 374, first: 394, row: 20, atMost: { x: 72, second: 12 }, atLeast: { x: 104, second: 4 } },
  wide: { x: 300, heading: 310, first: 336, row: 26, atMost: { x: 372, second: 14 }, atLeast: { x: 420, second: 3 } },
}

/**
 * In `marks`, under the map: how long somebody waits for each answer that doesn't come. All lines start at one point,
 * because end to end they would add up to a time that NPCI publishes nowhere.
 */
export function Waits({ layout, waits, none, words }: ReturnType<typeof waitsBy> & { layout: Layout; words: Words['waits'] }) {
  const { x, heading, first, row, ...scales } = WAITS[layout.name]
  if (none)
    return (
      <Label at={{ x, y: heading }} anchor="start" soft>
        {words.none[none]}
      </Label>
    )
  if (!waits.length) return null
  return (
    <>
      <Label at={{ x, y: heading }} anchor="start" soft>
        {words.heading[waits[0]!.limit]}
      </Label>
      {waits.map(({ id, seconds, limit }, i) => {
        const y = first + i * row
        const from = scales[limit]
        return (
          <Fragment key={id}>
            <Label at={{ x, y }} anchor="start">
              {words.names[id]}
            </Label>
            <Dimension from={{ x: from.x, y }} to={{ x: from.x + seconds * from.second, y }}>
              {words.time[limit](duration(seconds * 1000))}
            </Dimension>
          </Fragment>
        )
      })}
    </>
  )
}
