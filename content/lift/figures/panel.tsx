import type { Rect } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Spot } from '@/kit/Stage'
import { ink } from './building'

/** The buttons inside a lift, ten of them, for figures 4 and 5. In drawing units. */
export interface Panel {
  /** The plate they stand on. */
  plate: Rect
  /** The middle of the first button, and how far it is to the next one across and down. */
  x: number
  y: number
  across: number
  down: number
  columns: number
  radius: number
  /** The side of the square that a finger can press. */
  spot: number
}

interface PanelProps {
  panel: Panel
  /** The floor of the first button. */
  first: 0 | 1
  /** The floors that are pressed. */
  lit: readonly number[]
  /** The one that the reader pressed last. */
  fresh?: number | null
  /** The floor that the lift stands on, which can't be pressed. */
  here?: number
}

const buttonsOf = ({ x, y, across, down, columns }: Panel, first: number) =>
  Array.from({ length: 10 }, (_, i) => ({ floor: first + i, x: x + (i % columns) * across, y: y + Math.floor(i / columns) * down }))

/** In `art`: the plate and its round buttons. A pressed one is filled with ink, and the last one with yellow. */
export const PanelArt = ({ panel, first, lit, fresh, here }: PanelProps) => (
  <>
    <rect className="line-detail" {...panel.plate} />
    {buttonsOf(panel, first).map(({ floor, x, y }) => {
      const isLit = lit.includes(floor)
      const isFresh = isLit && floor === fresh
      return (
        <g key={floor}>
          {isFresh && <circle className="live" stroke="none" cx={x} cy={y} r={panel.radius} />}
          <circle
            className={floor === here ? 'line-past' : isFresh ? undefined : 'solid'}
            style={isLit && !isFresh ? ink : undefined}
            cx={x}
            cy={y}
            r={panel.radius}
          />
        </g>
      )
    })}
  </>
)

interface PanelButtonsProps extends PanelProps {
  /** What a button is called: "Floor 4". */
  name: (floor: number) => string
  /** A floor whose button does nothing, because the lift goes there in any case. */
  fixed?: number
  onPress: (floor: number) => void
}

/** In `marks`: the numbers, and a native button over each picture of one. */
export const PanelButtons = ({ panel, first, lit, fresh, here, name, fixed, onPress }: PanelButtonsProps) =>
  buttonsOf(panel, first).flatMap(({ floor, x, y }) => {
    const isLit = lit.includes(floor)
    return [
      <Label key={`number ${floor}`} at={{ x, y }} bare strong className={isLit ? (floor === fresh ? 'on-signal' : 'on-dark') : ''}>
        {floor}
      </Label>,
      floor !== fixed && (
        <Spot key={floor} x={x - panel.spot / 2} y={y - panel.spot / 2} width={panel.spot} height={panel.spot}>
          <button type="button" className="ring-close" aria-label={name(floor)} aria-pressed={isLit} disabled={floor === here} onClick={() => onPress(floor)} />
        </Spot>
      ),
    ]
  })
