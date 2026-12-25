import { Fragment, memo } from 'react'
import { Callout } from '@/kit/Callout'
import type { Layout } from '@/kit/geometry'
import { figureId } from '@/kit/ids'
import { Cross, Mark } from '@/kit/Mark'
import { darkPath } from '@/kit/objects/Sticker'
import { vars } from '@/kit/style'
import type { BlockDamage, QrCode } from '@/lib/qr'
import { RepairBoxes } from './print'

/**
 * How figure 5 tells a code's blocks apart: a colour, and a notch cut out of the middle of each dark square, so that a
 * reader who sees no colours can do it too. No figure has more than three colours, so the fourth block is ink. A notch is
 * drawn around the middle of its square, whose side is 1.
 */
const BLOCKS = [
  { kind: 'kind-1', notch: null },
  { kind: 'kind-2', notch: <circle r={0.2} /> },
  { kind: 'kind-3', notch: <path d="M-.35 -.1h.7v.2h-.7z" /> },
  { kind: '', notch: <path d="M-.1 -.35h.2v.7h-.2z" /> },
]

/**
 * In a <Sticker>: the dark squares of a code, each with the mark of its block, and in softer ink those that belong to
 * none. A notch is a pattern whose tile is one square, so that no square is an element of its own. Dragging the scratch
 * changes nothing in here.
 */
export const BlockSquares = memo(function BlockSquares({ code, figure, layout }: { code: QrCode; figure: number; layout: Layout['name'] }) {
  const { modules, places, size } = code
  return (
    <>
      <path className="dark" style={vars({ fill: 'var(--ink-soft)' })} d={darkPath(modules, size, (square) => !places[square])} />
      {BLOCKS.map(({ kind, notch }, block) => {
        const squares = darkPath(modules, size, (square) => places[square]?.block === block)
        const id = figureId(figure, `notch-${block + 1}`, layout)
        return (
          <Fragment key={block}>
            <path className={`dark ${kind}`} d={squares} />
            {notch && (
              <>
                <pattern id={id} width={1} height={1} patternUnits="userSpaceOnUse">
                  <g className="solid" stroke="none" transform="translate(.5 .5)">
                    {notch}
                  </g>
                </pattern>
                <path fill={`url(#${id})`} stroke="none" d={squares} />
              </>
            )}
          </Fragment>
        )
      })}
    </>
  )
})

/**
 * The strips of print.tsx with a swatch between the balloon and the boxes: one dark square of the block, which is the
 * key to the code. The boxes go `right` for it. Drawing units; `balloon`, `swatch` and `end`, the right edge of the last
 * box, are counted from the left end of a strip.
 */
const STRIPS = {
  narrow: { x: [22, 188], down: 24, balloon: 9, swatch: 26, right: 13, end: 143 },
  wide: { x: [472], down: 44, balloon: 9, swatch: 34, right: 20, end: 308 },
}

interface StripsProps {
  layout: Layout
  /** The middle of the first row. */
  top: number
  blocks: readonly BlockDamage[]
}

/** In `art`: the boxes of each block. */
export const SwatchedBoxes = (props: StripsProps & { before: readonly number[] | null }) => (
  <g transform={`translate(${STRIPS[props.layout.name].right} 0)`}>
    <RepairBoxes {...props} />
  </g>
)

/** In `marks`: the number and the swatch of each block, and a cross behind one that has lost too much. */
export function SwatchedMarks({ layout, top, blocks }: StripsProps) {
  const { x, down, balloon, swatch, end } = STRIPS[layout.name]
  return blocks.map(({ changed, limit }, i) => {
    const left = x[i % x.length]!
    const y = top + Math.floor(i / x.length) * down
    const { kind, notch } = BLOCKS[i]!
    return (
      <Fragment key={i}>
        <Callout n={i + 1} at={{ x: left + balloon, y }} />
        {/* On a chip of the plate, because these colours are the print's own. */}
        <Mark at={{ x: left + swatch, y }} width={12} height={12} className="print">
          <g stroke="none">
            <path className="solid" d="M-6 -6h12v12h-12z" />
            <g transform="scale(10)">
              <path className={`dark ${kind}`} d="M-.5 -.5h1v1h-1z" />
              <g className="solid">{notch}</g>
            </g>
          </g>
        </Mark>
        {changed.length > limit && <Cross at={{ x: left + end, y }} dx={8} />}
      </Fragment>
    )
  })
}
