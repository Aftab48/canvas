import { Fragment } from 'react'
import { Callout } from '@/kit/Callout'
import type { Layout } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Cross } from '@/kit/Mark'
import { vars } from '@/kit/style'
import type { BlockDamage, QrCode } from '@/lib/qr'
import type { Findings } from './address'
import { outlinePath } from './outline'

/** For a path of dark squares that are printed there but not what the figure is about. */
export const SOFT = vars({ fill: 'var(--ink-soft)' })

/** Drawing units. `first` and `balloon` are counted from the left end of a strip. */
const STRIPS = {
  narrow: { x: [22, 188], down: 24, balloon: 9, first: 22, pitch: 10, width: 8, height: 14 },
  wide: { x: [472], down: 44, balloon: 9, first: 28, pitch: 24, width: 20, height: 24 },
}

interface StripsProps {
  layout: Layout
  /** The middle of the first row. */
  top: number
  blocks: readonly BlockDamage[]
}

/** Two blocks stand one above the other, because at level Q the first strip would run into the second. */
function stripPlace({ name }: Layout, top: number, i: number, count: number) {
  const { x, down } = STRIPS[name]
  const columns = count > 2 ? x.length : 1
  return { x: x[i % columns]!, y: top + Math.floor(i / columns) * down }
}

const isLost = ({ changed, limit }: BlockDamage) => changed.length > limit

/**
 * In `art`: for each block a box for every byte it can repair, struck off once used. `before` marks those the last action
 * used. A block that has lost more than it can repair is all hatching, because nothing in it was repaired.
 */
export function RepairBoxes({ layout, top, blocks, before }: StripsProps & { before: readonly number[] | null }) {
  const { first, pitch, width, height } = STRIPS[layout.name]
  const box = `h${width}v${height}h${-width}z`
  const strike = `m0 ${height}l${width} ${-height}`
  /** The same thing drawn in each box of a strip, from one number to another. */
  const each = (draw: (block: BlockDamage, i: number) => [shape: string, from: number, to: number]) =>
    blocks
      .map((block, i) => {
        const { x, y } = stripPlace(layout, top, i, blocks.length)
        const [shape, from, to] = draw(block, i)
        return Array.from({ length: Math.max(0, to - from) }, (_, n) => `M${x + first + (from + n) * pitch} ${y - height / 2}${shape}`).join('')
      })
      .join('')
  /** How many boxes were struck off before the last action, and how many are now. */
  const used = (block: BlockDamage, i: number) => {
    const now = isLost(block) ? 0 : block.changed.length
    return [Math.min(before?.[i] ?? now, now), now] as const
  }
  const fresh = each((block, i) => [box, ...used(block, i)])
  return (
    <>
      <path className="solid line-detail" d={each((block) => [box, 0, block.limit])} />
      {blocks.some(isLost) && (
        <Hatch name="spent" close>
          {blocks.map((block, i) => isLost(block) && <path key={i} d={each((one, at) => [box, 0, at === i ? one.limit : 0])} />)}
        </Hatch>
      )}
      <path d={each((block, i) => [strike, 0, used(block, i)[0]])} />
      {/* The repairs that the last action used are struck together. Another action starts another group, and so a finger that
          is still down adds to the same one. */}
      {fresh && (
        <g key={before?.join()}>
          <path className="live" stroke="none" d={fresh} />
          <path d={fresh} />
          <path className="on-signal drawn" pathLength={1} d={each((block, i) => [strike, ...used(block, i)])} />
        </g>
      )}
    </>
  )
}

/** In `marks`: the number of each block in front of its strip, and a cross behind one that has lost too much. */
export function RepairMarks({ layout, top, blocks }: StripsProps) {
  const { balloon, first, pitch, width } = STRIPS[layout.name]
  return blocks.map((block, i) => {
    const { x, y } = stripPlace(layout, top, i, blocks.length)
    return (
      <Fragment key={i}>
        <Callout n={i + 1} at={{ x: x + balloon, y }} />
        {isLost(block) && <Cross at={{ x: x + first + (block.limit - 1) * pitch + width, y }} dx={8} />}
      </Fragment>
    )
  })
}

/** What lies where on a code of a size: worked out once, because a finger that goes on scratching a lost code draws it at every step. */
const places = new Map<number, Record<'topLeft' | 'topRight' | 'bottomLeft' | 'format', { squares: number[]; lines: string }>>()

function placesOn({ size, roles }: QrCode) {
  const known = places.get(size)
  if (known) return known
  const far = size - 7
  const corner = (left: number, top: number) => ({
    squares: Array.from({ length: 49 }, (_, i) => (top + Math.floor(i / 7)) * size + left + (i % 7)),
    lines: `M${left} ${top}h7v7h-7zl7 7m0 -7l-7 7`,
  })
  const strip = [...roles.keys()].filter((square) => roles[square] === 'format')
  const found = {
    topLeft: corner(0, 0),
    topRight: corner(far, 0),
    bottomLeft: corner(0, far),
    format: { squares: strip, lines: `${outlinePath(new Set(strip), size)}M7 7l3 3m0 -3l-3 3` },
  }
  places.set(size, found)
  return found
}

/** The light ones among these squares, which are in reading order, as one path. */
function lightPath(squares: readonly number[], modules: ArrayLike<number>, size: number) {
  let path = ''
  for (let i = 0; i < squares.length; ) {
    let end = i
    while (end < squares.length && !modules[squares[end]!] && (end === i || (squares[end] === squares[end - 1]! + 1 && squares[end]! % size))) end++
    if (end > i) path += `M${squares[i]! % size} ${Math.floor(squares[i]! / size)}h${end - i}v1h${i - end}z`
    i = Math.max(end, i + 1)
  }
  return path
}

/** In a <Sticker>: a frame, hatching and a cross over each corner marker that a reader can't find, or the format strip. */
export function LostParts({ code, findings, scale }: { code: QrCode; findings: Findings; scale: number }) {
  const { damaged, located, verdict } = findings
  const { format, ...corners } = placesOn(code)
  const parts = [
    ...Object.entries(corners).filter(([name]) => !located[name as keyof typeof located]),
    // The strip is one square wide. A code whose corner is lost gets no verdict on its strip, so there is one or the other.
    ...(verdict === 'format-unreadable' ? [['format', format] as const] : []),
  ]
  // Each part is a group of its own, so that the one which is lost now has its hatching and its cross ruled in.
  return parts.map(([name, { squares, lines }]) => (
    <g key={name} className="ruled">
      <Hatch name={`lost-${name}`} scale={scale} close={name === 'format'}>
        <path d={lightPath(squares, damaged, code.size)} />
      </Hatch>
      <path className="casing" d={lines} />
      <path className="fault" d={lines} />
    </g>
  ))
}
