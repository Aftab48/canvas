import type { ReactNode } from 'react'
import { fmt } from '@/kit/format'
import { useStage } from '@/kit/context'
import type { Point } from '@/lib/gps'

// Symbols that keep their size in pixels, many to one SVG. In figure 7 every move of the phone also moves the six
// satellites and all that hangs on them. A <Mark at> for each is placed by its style, and on a phone the browser spent
// more time on eighteen of those styles than on everything else in the figure. A pin is placed by two attributes.

/** In `marks`: a sheet over the whole stage, where one unit is one pixel. Its children are pins. */
export const Pins = ({ children }: { children: ReactNode }) => (
  <svg className="stage-over mark" aria-hidden="true">
    {children}
  </svg>
)

/** A symbol round 0,0 in pixels, at a place in drawing units. */
export function Pin({ at, children }: { at: Point; children: ReactNode }) {
  const { width, height } = useStage().layout
  return (
    <svg x={`${fmt((at.x / width) * 100)}%`} y={`${fmt((at.y / height) * 100)}%`} overflow="visible">
      {children}
    </svg>
  )
}
