import { useStage } from './context'
import { dimensionShape, pathOf, type Point } from './geometry'
import { Label } from './Label'
import { Arrowhead } from './Mark'
import { Over } from './Stage'

export interface DimensionProps {
  from: Point
  to: Point
  /** The value, with its unit. */
  children: string
  /** Starts at a point that carries a mark already, so there is no arrowhead there. */
  reach?: boolean
  /** Which end the value goes to when it does not fit in the line, or with `outside`. */
  beyond?: 'start' | 'end'
  /** Puts the value beyond the end even when it would fit in the line. */
  outside?: boolean
  /** 'under-art' to lie under everything in `art`, 'print' on a printed plate. */
  className?: string
}

/** How long something is, written on the thing itself: a line with the value in a break and an arrowhead at each end. */
export function Dimension({ from, to, children, reach, beyond, outside, className }: DimensionProps) {
  const { layout } = useStage()
  const { lines, heads, label } = dimensionShape(from, to, children, layout, { reach, beyond, outside })
  return (
    <>
      <Over className={className}>
        <path className="line-detail" d={lines.map(pathOf).join('')} />
      </Over>
      {heads.map((head, i) => (
        <Arrowhead key={i} {...head} className={`line-detail ${className ?? ''}`} />
      ))}
      <Label {...label} className={className}>
        {children}
      </Label>
    </>
  )
}
