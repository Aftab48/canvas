import { Fragment } from 'react'
import { Callout } from '@/kit/Callout'
import type { Layout } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Cross } from '@/kit/Mark'
import { darkPath } from '@/kit/objects/Sticker'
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
  return (
    <>
      <path className="solid line-detail" d={each((block) => [box, 0, block.limit])} />
      {blocks.some(isLost) && (
        <Hatch name="spent" close>
          <path d={each((block) => [box, 0, isLost(block) ? block.limit : 0])} />
        </Hatch>
      )}
      <path d={each((block, i) => [strike, 0, used(block, i)[0]])} />
      <path className="live" d={each((block, i) => [box, ...used(block, i)])} />
      <path className="on-signal" d={each((block, i) => [strike, ...used(block, i)])} />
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

/** In a <Sticker>: a frame, hatching and a cross over each corner marker that a reader can't find, or the format strip. */
export function LostParts({ code, findings, scale }: { code: QrCode; findings: Findings; scale: number }) {
  const { size, roles } = code
  const { damaged, located, verdict } = findings
  const far = size - 7
  const corner = (left: number, top: number) => ({
    squares: Array.from({ length: 49 }, (_, i) => (top + Math.floor(i / 7)) * size + left + (i % 7)),
    cross: `M${left} ${top}l7 7m0 -7l-7 7`,
  })
  const parts = [
    !located.topLeft && corner(0, 0),
    !located.topRight && corner(far, 0),
    !located.bottomLeft && corner(0, far),
    verdict === 'format-unreadable' && {
      squares: [...roles.keys()].filter((square) => roles[square] === 'format'),
      cross: 'M7 7l3 3m0 -3l-3 3',
    },
  ].filter((part) => part !== false)
  if (parts.length === 0) return null

  const squares = new Set(parts.flatMap((part) => part.squares))
  const lines = outlinePath(squares, size) + parts.map(({ cross }) => cross).join('')
  return (
    <>
      {/* The strip is one square wide. A code whose corner is lost gets no verdict on its strip, so there is one or the other. */}
      <Hatch name="lost" scale={scale} close={verdict === 'format-unreadable'}>
        <path d={darkPath(damaged.map((dark) => 1 - dark), size, (square) => squares.has(square))} />
      </Hatch>
      <path className="casing" d={lines} />
      <path className="fault" d={lines} />
    </>
  )
}
