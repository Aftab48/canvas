import type { Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { doorOf, yOf, type House } from './building'

interface NameProps {
  house: House
  floor: number
  /** How many stand nearer to the doors. */
  place?: number
  /** For whoever is filled with ink. */
  strong?: boolean
  children: string
}

/** The name of somebody who stands on a landing, at their left. */
export const Name = ({ house, floor, place = 0, strong, children }: NameProps) => (
  <Label
    at={{ x: doorOf(house) - house.stand - place * house.gap - 0.19 * house.person, y: yOf(house, floor) }}
    dx={-6}
    dy={-12}
    anchor="end"
    bare
    strong={strong}
  >
    {children}
  </Label>
)

/** The point on the chart where what the reader did has led. */
export const LiveDot = ({ at }: { at: Point }) => (
  <Mark at={at} width={12} height={12}>
    <circle className="live" stroke="none" r={4.5} />
    <circle r={4.5} />
  </Mark>
)
