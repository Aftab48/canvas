import { fmt } from '@/kit/format'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { codeAt, examine } from './figures/address'
import { outlinePath } from './figures/outline'
import { START } from './figures/scratch-state'

const CODE = codeAt(START.level)
const { damaged } = examine(CODE, START.hit)

/** Where the sticker lies: its outline on the edges of the still, whose foot falls between two rows of squares. */
const [X, Y, SIDE] = [1, 4, 180]

/** The upper part of figure 1 at rest, for the contents page. The coin is not yellow, because nobody can grab it here. */
export default function Still() {
  const { size } = CODE
  const { x, y } = START.strokes[0]![1]!
  return (
    <svg className="mark contents-still" viewBox="0 0 182 120" width={182} height={120} aria-hidden="true">
      {/* The inner one cuts off what runs over its edge. */}
      <svg width={182} height={120}>
        <Sticker x={X} y={Y} side={SIDE} size={size}>
          <path className="dark" d={darkPath(damaged, size, (square) => square < 25 * size)} />
          <path className="line-past" d={outlinePath(START.hit, size)} />
        </Sticker>
        <g className="print" transform={`translate(${fmt(X + x * SIDE)} ${fmt(Y + y * SIDE)})`}>
          <circle className="solid" r={7.25} />
          <circle className="line-detail" r={4.75} />
        </g>
      </svg>
    </svg>
  )
}
