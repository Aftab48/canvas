import { fmt } from '@/kit/format'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { vars } from '@/kit/style'
import { codeAt, examine } from './figures/address'
import { outlinePath } from './figures/outline'
import { START } from './figures/scratch-state'

const CODE = codeAt(START.level)
const { damaged } = examine(CODE, START.hit)

/** The sticker is as wide as the still, whose foot falls between two rows of squares. Its outline runs over the edges. */
const [SIDE, FOOT] = [180, 116]

/** The upper part of figure 1 at rest, for the contents page. The coin is not yellow, because nobody can grab it here. */
export default function Still() {
  const { size } = CODE
  const { x, y } = START.strokes[0]![1]!
  return (
    <svg
      className="mark contents-still"
      viewBox={`0 0 ${SIDE} ${FOOT}`}
      width={SIDE}
      height={FOOT}
      // The sheet that it becomes on the essay's page has the same name, and the same shape down to the still's foot.
      style={vars({ viewTransitionName: 'still-qr-code' })}
      aria-hidden="true"
    >
      {/* The inner one cuts off what runs over the foot. */}
      <svg x={-1} y={-1} width={SIDE + 2} height={FOOT + 1} viewBox={`-1 -1 ${SIDE + 2} ${FOOT + 1}`}>
        <Sticker x={0} y={0} side={SIDE} size={size}>
          <path className="dark" d={darkPath(damaged, size, (square) => square < 25 * size)} />
          <path className="line-past" d={outlinePath(START.hit, size)} />
        </Sticker>
        <g className="print" transform={`translate(${fmt(x * SIDE)} ${fmt(y * SIDE)})`}>
          {/* Back along the scratch it has just made. */}
          <g className="still-moves" style={vars({ '--way-x': -0.83, '--way-y': 0.56 })}>
            <circle className="solid" r={7.25} />
            <circle className="line-detail" r={4.75} />
          </g>
        </g>
      </svg>
    </svg>
  )
}
