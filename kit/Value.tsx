import { memo } from 'react'

/**
 * A printed value. Its unit is set lighter, whether it is given apart or a formatter joined it on, as in "4 m". With `turns`
 * a figure that changes is turned to, as on a numbering machine: kit/arrivals.ts draws that over the text, which stays one
 * piece, because a screen reader stops at every element that a number is cut into.
 */
export const Value = memo(({ text, unit, turns }: { text: string; unit?: string; turns?: boolean }) => (
  <>
    {text.split(/(\u00a0[^\d\s]+)/).map((part, i) => {
      if (i % 2) return <span key={i} className="unit">{part}</span>
      return turns && /\d/.test(part) ? <span key={i} className="wheels">{part}</span> : part
    })}
    {unit && <span className="unit">{`\u00a0${unit}`}</span>}
  </>
))
Value.displayName = 'Value'
