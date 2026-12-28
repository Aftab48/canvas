import { memo, type Dispatch, type ReactNode } from 'react'
import { fmt } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Arrowhead, Cross, Mark, Tick } from '@/kit/Mark'
import { Spot } from '@/kit/Stage'
import { characterOf, type ByteFate } from '@/lib/qr'

/** Figure 4: a block of bytes as it arrived, the repairs its check bytes pay for, and what the repair gives back. */

interface Byte {
  value: number
  isCheck: boolean
  isWrong: boolean
  /** The last action corrupted it, put it back, or added it. */
  isLive: boolean
}

export interface BlockProps {
  layout: Layout
  /** The whole block as it arrived, message first. */
  bytes: readonly Byte[]
  /** One for each byte that can be repaired. */
  repairs: readonly { isUsed: boolean; isLive: boolean }[]
  /** The message once the repair is over. */
  after: readonly { value: number; fate: ByteFate }[]
  /** More bytes are wrong than can be repaired, so nothing was. */
  isLost: boolean
}

/**
 * Drawing units. `label` is the middle of a row's name and `y` the top of the row. `foot` is the hatched band of a check
 * byte, and `patch` what the hatching keeps clear of the value or the cross inside it, from the sides and from top and foot.
 */
export const PLACES = {
  narrow: {
    height: 304,
    byte: { x: 6, pitch: 44, width: 40, height: 44, foot: 8, patch: [7, 4] },
    message: { label: 14, y: 30 },
    checks: { label: 98, y: 112 },
    repairs: { y: 173, width: 20, height: 24, patch: [3, 5] },
    after: { label: 213, x: 6, y: 228, pitch: 43.5, height: 44, patch: [9, 4] },
    arrow: [{ x: 180, y: 174 }, { x: 180, y: 220 }],
  },
  wide: {
    height: 312,
    byte: { x: 24, pitch: 64, width: 56, height: 60, foot: 10, patch: [9, 7] },
    message: { label: 31, y: 54 },
    checks: { label: 150, y: 173 },
    repairs: { y: 254, width: 24, height: 28, patch: [4, 6] },
    after: { label: 93, x: 576, y: 113, pitch: 35, height: 60, patch: [0, 9] },
    arrow: [{ x: 538, y: 143 }, { x: 566, y: 143 }],
  },
} as const

interface Box extends Point {
  width: number
  height: number
}

/** Where every box of a drawing stands. */
function boxesOf({ layout, bytes, repairs, after }: BlockProps) {
  const { byte, message, checks, repairs: repair, after: strip } = PLACES[layout.name]
  const { width, height, pitch } = byte
  const letters = after.length
  return {
    bytes: bytes.map((one, i) => ({
      ...one,
      ...(one.isCheck ? { x: byte.x + (i - letters) * pitch, y: checks.y } : { x: byte.x + i * pitch, y: message.y }),
      width,
      height,
    })),
    /** In the middle under the two check bytes that pay for it. */
    repairs: repairs.map((one, i) => ({ ...one, ...repair, x: fmt(byte.x + (2 * i + 0.5) * pitch + (width - repair.width) / 2) })),
    after: after.map((one, i) => ({ ...one, x: fmt(strip.x + i * strip.pitch), y: strip.y, width: strip.pitch, height: strip.height })),
  }
}

/** Boxes as one path, each drawn in by so much at both sides and at the top and the foot. */
const pathOf = (boxes: readonly Box[], [across, down]: readonly [number, number] = [0, 0]) =>
  boxes
    .map(({ x, y, width, height }) => `M${x + across} ${y + down}h${width - 2 * across}v${height - 2 * down}h${2 * across - width}z`)
    .join('')

/** In `art`: the boxes, their hatching, and the arrow from what arrived to what came out. */
export function ByteBoxes(props: BlockProps) {
  const { layout, isLost } = props
  const { byte, repairs: repair, after: strip, arrow } = PLACES[layout.name]
  const { bytes, repairs, after } = boxesOf(props)
  const checks = bytes.filter(({ isCheck }) => isCheck)
  /** The part of a box that holds the value: all of it but the band of a check byte. */
  const faces = bytes.map((one) => (one.isCheck ? { ...one, height: one.height - byte.foot } : one))
  const wrong = faces.filter(({ isWrong }) => isWrong)
  const bands = pathOf(checks.map((one) => ({ ...one, y: one.y + one.height - byte.foot, height: byte.foot })))
  const spoilt = after.filter(({ fate }) => fate === 'wrong')
  const [first] = after
  return (
    <>
      <path className="solid" d={pathOf(bytes)} />
      {faces.map((face, i) => face.isLive && !face.isWrong && <path key={i} className="live" stroke="none" d={pathOf([face])} />)}
      <Hatch name="wrong">
        {faces.map((face, i) => face.isWrong && <path key={i} d={pathOf([face])} />)}
      </Hatch>
      {/* The value stands clear of the hatching. Yellow under the lines themselves would swallow them in blueprint. */}
      <path className="solid" stroke="none" d={pathOf(wrong.filter(({ isLive }) => !isLive), byte.patch)} />
      {faces.map((face, i) => face.isLive && face.isWrong && <path key={i} className="live line-detail" d={pathOf([face], byte.patch)} />)}
      <Hatch name="check" kind="plain">
        <path d={bands} />
      </Hatch>
      <path className="line-detail" d={bands} />
      <path d={pathOf(bytes)} />

      {/* A line comes down to each repair from both check bytes that pay for it. */}
      <path
        className="line-detail"
        d={repairs.map(({ x, y, width }) => `M${x} ${y}V${checks[0]!.y + byte.height}m${width} 0V${y}`).join('')}
      />
      <path className="solid line-detail" d={pathOf(repairs)} />
      <Hatch name="spent">{isLost && repairs.map((repair, i) => <path key={i} d={pathOf([repair])} />)}</Hatch>
      <path className="solid" stroke="none" d={pathOf(isLost ? repairs : [], repair.patch)} />
      <path className="live line-detail" d={pathOf(repairs.filter(({ isLive }) => isLive && !isLost))} />
      {repairs.map(
        ({ x, y, width, height, isUsed, isLive }, i) =>
          isUsed && <path key={i} className={isLive ? 'on-signal drawn' : 'drawn'} pathLength={1} d={`M${x} ${y + height}l${width} ${-height}`} />,
      )}

      <path d={`M${arrow[0].x} ${arrow[0].y}L${arrow[1].x} ${arrow[1].y}`} />
      <path className="solid" stroke="none" d={pathOf(after)} />
      <Hatch name="spoilt">
        {after.map((one, i) => one.fate === 'wrong' && <path key={i} d={pathOf([one])} />)}
      </Hatch>
      <path className="solid" stroke="none" d={pathOf(spoilt, strip.patch)} />
      {/* One strip, so that it doesn't look like something to tap. Dashed when nothing came out of the repair. */}
      <path
        className={isLost ? 'line-past' : undefined}
        d={pathOf([{ ...first!, width: after.length * strip.pitch }]) + after.slice(1).map(({ x, y, height }) => `M${x} ${y}v${height}`).join('')}
      />
    </>
  )
}

const middleOf = ({ x, y, width, height }: Box) => ({ x: x + width / 2, y: y + height / 2 })

/**
 * Marks that come and go together. When one comes or goes, the browser works out the style of everything in the same
 * parent again, and for all the marks of this drawing that takes a slowed phone 30 ms at every tap.
 */
const Group = ({ children }: { children: ReactNode }) => <div style={{ display: 'contents' }}>{children}</div>

/** A character with its number under it, or the number alone. */
function Value({ at, value, isCheck = false, isLive = false }: { at: Point; value: number; isCheck?: boolean; isLive?: boolean }) {
  const character = isCheck ? null : characterOf(value)
  const className = isLive ? 'on-signal' : undefined
  return (
    <>
      {character === ' ' && (
        <Mark at={at} dy={-6} width={12} height={8} className={className}>
          <path d="M-5 -3V3H5V-3" />
        </Mark>
      )}
      {character !== null && character !== ' ' && (
        <Label at={at} dy={-8} large bare className={className}>
          {character}
        </Label>
      )}
      <Label at={at} dy={character === null ? 0 : 9} soft={character !== null && !isLive} bare className={className}>
        {value}
      </Label>
    </>
  )
}

/** Low enough for the focus ring of a byte to fit in between. */
const under = (box: Box) => ({ at: { x: middleOf(box).x, y: box.y + box.height }, dy: 12 })

interface ArrivedProps extends Byte, Box {
  layout: Layout
  i: number
  /** What a screen reader calls it. */
  name: string
  dispatch: Dispatch<{ type: 'tap'; byte: number }>
}

/** A byte as it arrived, with the button that corrupts it. A tap changes one or two of them, so the others are left alone. */
const Arrived = memo(function Arrived({ layout, i, name, dispatch, isWrong, isCheck, ...one }: ArrivedProps) {
  const { pitch, width, foot } = PLACES[layout.name].byte
  const gap = pitch - width
  return (
    <Group>
      <Value {...one} isCheck={isCheck} at={middleOf(isCheck ? { ...one, height: one.height - foot } : one)} />
      {isWrong && <Cross {...under(one)} />}
      <Spot x={one.x - gap / 2} y={one.y - gap / 2} width={pitch} height={one.height + gap}>
        <button type="button" className="ring-close" aria-pressed={isWrong} aria-label={name} onClick={() => dispatch({ type: 'tap', byte: i })} />
      </Spot>
    </Group>
  )
})

/** A byte that came out of the repair, with a tick if it was put right and a cross if it is still wrong. */
const Returned = memo(function Returned({ value, fate, ...cell }: Box & { value: number; fate: ByteFate }) {
  return (
    <Group>
      <Value value={value} at={middleOf(cell)} />
      {fate === 'repaired' && <Tick {...under(cell)} />}
      {fate === 'wrong' && <Cross {...under(cell)} />}
    </Group>
  )
})

interface MarksProps extends BlockProps, Pick<ArrivedProps, 'dispatch'> {
  words: { received: string; checks: string; none: string; after: string }
  nameOf: (byte: Byte, i: number) => string
}

/** In `marks`: the names of the rows, the values, a sign under each byte that needs one, and the buttons. */
export function ByteMarks({ words, nameOf, dispatch, ...block }: MarksProps) {
  const { layout, isLost } = block
  const { byte, message, checks, after: strip, arrow } = PLACES[layout.name]
  const { bytes, repairs, after } = boxesOf(block)
  const arrived = bytes.map((one, i) => <Arrived key={i} layout={layout} i={i} name={nameOf(one, i)} dispatch={dispatch} {...one} />)
  return (
    <>
      <Label at={{ x: byte.x, y: message.label }} anchor="start">
        {words.received}
      </Label>
      <Label at={{ x: byte.x, y: checks.label }} anchor="start">
        {words.checks}
      </Label>
      <Label at={{ x: strip.x, y: strip.label }} anchor="start">
        {words.after}
      </Label>
      <Arrowhead className="" at={arrow[1]} from={arrow[0]} />
      {after.map((one, i) => (
        <Returned key={i} {...one} />
      ))}
      {arrived.slice(0, after.length)}
      <Group>
        {arrived.length > after.length ? (
          arrived.slice(after.length)
        ) : (
          <Label at={{ x: byte.x, y: checks.y + byte.height / 2 }} anchor="start" soft>
            {words.none}
          </Label>
        )}
      </Group>
      <Group>{isLost && repairs.map((one, i) => <Cross key={i} at={middleOf(one)} />)}</Group>
    </>
  )
}
