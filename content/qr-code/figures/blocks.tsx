import { Fragment, memo } from 'react'
import { Callout } from '@/kit/Callout'
import type { Layout, Point } from '@/kit/geometry'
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

const notchId = (figure: number, block: number, layout: string) => figureId(figure, `notch-${block + 1}`, layout)

interface SquaresProps {
  figure: number
  layout: Layout['name']
}

/**
 * In a <Sticker>, once and before its <BlockSquares>: the notches as patterns whose tile is one square, so that no square
 * has to be an element of its own.
 */
export const Notches = ({ figure, layout }: SquaresProps) =>
  BLOCKS.map(
    ({ notch }, block) =>
      notch && (
        <pattern key={block} id={notchId(figure, block, layout)} width={1} height={1} patternUnits="userSpaceOnUse">
          <g className="solid" stroke="none" transform="translate(.5 .5)">
            {notch}
          </g>
        </pattern>
      ),
  )

/**
 * In a <Sticker>: the dark squares of a code, each with the mark of its block, and in softer ink those that belong to
 * none. Dragging the scratch changes nothing in here, so React skips it.
 */
export const BlockSquares = memo(function BlockSquares({ code, figure, layout }: SquaresProps & { code: QrCode }) {
  const { modules, places, size } = code
  return (
    <>
      <path className="dark" style={vars({ fill: 'var(--ink-soft)' })} d={darkPath(modules, size, (square) => !places[square])} />
      {BLOCKS.map(({ kind, notch }, block) => {
        const squares = darkPath(modules, size, (square) => places[square]?.block === block)
        return (
          <Fragment key={block}>
            <path className={`dark ${kind}`} d={squares} />
            {notch && <path fill={`url(#${notchId(figure, block, layout)})`} stroke="none" d={squares} />}
          </Fragment>
        )
      })}
    </>
  )
})

/** With the shuffle off each block is one upright band. Its balloon stands under the middle of it, in the light margin. */
export const BANDS = [32, 23.5, 15.5, 9.5].map((x) => ({ x, y: 39 }))

const LEADERS = BANDS.map(({ x, y }) => `M${x} ${y}v-3.5`).join('')

/**
 * In a <Sticker>: the lines from the balloons to the bands. They are drawn here and not by the balloons' <Callout>, so
 * that the scratch lies over them.
 */
export const BandLeaders = () => (
  <>
    <path className="casing" d={LEADERS} />
    <path className="leader" d={LEADERS} />
    <path className="leader-dot" d={BANDS.map(({ x, y }) => `M${x} ${y - 3.5}h.01`).join('')} />
  </>
)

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

/** One dark square of a block, on a chip of the plate, because these colours are the print's own. */
const Swatch = ({ block, at, width = 12 }: { block: number; at?: Point; width?: number }) => {
  const { kind, notch } = BLOCKS[block]!
  return (
    <Mark at={at} width={width} height={12} className="print">
      <g stroke="none">
        <path className="solid" d="M-6 -6h12v12h-12z" />
        <g transform="scale(10)">
          <path className={`dark ${kind}`} d="M-.5 -.5h1v1h-1z" />
          <g className="solid">{notch}</g>
        </g>
      </g>
    </Mark>
  )
}

/** For the key: the swatches of all the blocks, each as wide as a balloon, so that it stands under its number. */
export const Swatches = () => BLOCKS.map((_, block) => <Swatch key={block} block={block} width={18} />)

/** In `marks`: the number and the swatch of each block, and a cross behind one that has lost too much. */
export function SwatchedMarks({ layout, top, blocks }: StripsProps) {
  const { x, down, balloon, swatch, end } = STRIPS[layout.name]
  return blocks.map(({ changed, limit }, i) => {
    const left = x[i % x.length]!
    const y = top + Math.floor(i / x.length) * down
    return (
      <Fragment key={i}>
        <Callout n={i + 1} at={{ x: left + balloon, y }} />
        <Swatch block={i} at={{ x: left + swatch, y }} />
        {changed.length > limit && <Cross at={{ x: left + end, y }} dx={8} />}
      </Fragment>
    )
  })
}
