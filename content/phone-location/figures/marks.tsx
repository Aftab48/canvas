import { useStage } from '@/kit/context'
import { isOnStage } from '@/kit/geometry'
import { Handle, type HandleProps } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import type { Point } from '@/lib/gps'
import { SatelliteShape } from './shapes'
import { tagPlace } from './shared'

// The marks of this essay that need the stage around them, for `marks`. The plain symbols are in shapes.tsx.

type SatelliteHandleProps = Pick<HandleProps, 'name' | 'value' | 'at' | 'move' | 'onMove' | 'onKey' | 'order'> & { letter: string }

/**
 * A satellite that the reader drags. The focus ring goes round the panels as well as the hub, so keep its place 31 px
 * from the sides of the stage (44 units when wide), or the stage cuts the ring off.
 */
export const SatelliteHandle = ({ letter, ...handle }: SatelliteHandleProps) => (
  <Handle {...handle} look={{ width: 48, height: 22, square: true }}>
    <Mark width={48} height={22}>
      <SatelliteShape letter={letter} live />
    </Mark>
  </Handle>
)

/** The letter that breaks the line of a satellite's range circle, beside where that passes the phone. Not drawn off the stage. */
export function RangeTag({ letter, satellite, phone, radius }: { letter: string; satellite: Point; phone: Point; radius: number }) {
  const at = tagPlace(satellite, phone, radius)
  return isOnStage(at, useStage().layout) && <Label at={at}>{letter}</Label>
}
