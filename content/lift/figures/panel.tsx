import { Fragment } from 'react'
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

/** From the edge of a lit button to the ring inside it. */
const RING = 4

/**
 * In `art`: the plate and its round buttons. A lit one has a ring inside its edge and is filled with ink, or with yellow if
 * the reader pressed it last. The ring says that it is lit, because the yellow is so light that only its colour would.
 */
export const PanelArt = ({ panel, first, lit, fresh, here }: PanelProps) => (
  <>
    <rect className="line-detail" {...panel.plate} />
    {buttonsOf(panel, first).map(({ floor, x, y }) => {
      const isLit = lit.includes(floor)
      const isFresh = isLit && floor === fresh
      return (
        // A new picture when it goes on or off, so that nothing of the other one's style is left on it.
        <g key={`${floor} ${isLit}`}>
          {isFresh && <circle className="live" stroke="none" cx={x} cy={y} r={panel.radius} />}
          <circle
            className={floor === here ? 'line-past' : isFresh ? undefined : 'solid'}
            style={isLit && !isFresh ? ink : undefined}
            cx={x}
            cy={y}
            r={panel.radius}
          />
          {isLit && <circle className={`line-detail ${isFresh ? 'on-signal' : 'on-dark'}`} cx={x} cy={y} r={panel.radius - RING} />}
        </g>
      )
    })}
  </>
)

interface PanelButtonsProps extends PanelProps {
  /** What stands on the upper edge of the plate: whose buttons these are. */
  title: string
  /** What a button is called: "Floor 4". */
  name: (floor: number) => string
  /** A floor whose button does nothing, because the lift goes there in any case. */
  fixed?: number
  onPress: (floor: number) => void
}

/** In `marks`: whose they are, the numbers, and a native button over each picture of one. */
export const PanelButtons = ({ panel, title, first, lit, fresh, here, name, fixed, onPress }: PanelButtonsProps) => (
  <>
    <Label at={panel.plate} dx={12} anchor="start" strong>
      {title}
    </Label>
    {buttonsOf(panel, first).map(({ floor, x, y }) => {
      const ground = !lit.includes(floor) ? '' : floor === fresh ? 'on-signal' : 'on-dark'
      return (
        <Fragment key={floor}>
          <Label at={{ x, y }} bare strong className={ground}>
            {/* Its own block, because a high-contrast mode paints a plate behind each block of text, here in the number's own colour. */}
            <span className={ground || undefined} style={ground ? { display: 'block', forcedColorAdjust: 'none' } : undefined}>
              {floor}
            </span>
          </Label>
          {floor !== fixed && (
            <Spot x={x - panel.spot / 2} y={y - panel.spot / 2} width={panel.spot} height={panel.spot}>
              <button
                type="button"
                className="ring-close"
                aria-label={name(floor)}
                aria-pressed={!!ground}
                disabled={floor === here}
                onClick={() => onPress(floor)}
              />
            </Spot>
          )}
        </Fragment>
      )
    })}
  </>
)
