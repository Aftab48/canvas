import type { ReactNode } from 'react'
import { useTell } from './context'
import { Cross, Tick } from './Mark'
import { Value } from './Value'

export interface ReadoutProps {
  /** The thing measured, in sentence case. Leave it out for the figure's verdict, which is a plain sentence. */
  label?: string
  /** The value, from kit/format.ts if it is a number. A value that is a word starts in lower case. */
  value: string | number
  /** One word or several, joined to the value by a no-break space: "points". Leave it out if the formatter wrote one. */
  unit?: string
  /** 'pass' puts a tick in front of a verdict and after a value, 'fault' a cross. */
  tone?: 'pass' | 'fault'
  /** A mark of the figure's own, in place of the tick or the cross. */
  mark?: ReactNode
  /** The value for a screen reader, with its units written out: "4 metres". */
  spoken?: string
  /** The longest value it can have. Its room is kept, so that nothing below or beside it moves. */
  room?: string
}

/**
 * A live number, or the verdict. The figure reads a change out once the reader has been still for half a second. That is
 * why the output element is not a live region itself: it would speak at every step of a drag.
 */
export function Readout({ label = '', value, unit, tone, mark, spoken, room }: ReadoutProps) {
  const text = unit ? `${value}\u00a0${unit}` : String(value)
  useTell(label ? 'readout' : 'verdict', label, [label, spoken ?? text].filter(Boolean).join(' '))
  const printed = <Value text={String(value)} unit={unit} turns={label !== ''} />
  const sign = mark ?? (tone === 'pass' ? <Tick size={12} /> : tone === 'fault' ? <Cross size={12} /> : null)
  return (
    <p className={label ? 'readout' : 'readout verdict'} data-tone={tone}>
      {!label && sign}
      {label && <span className="readout-label">{`${label} `}</span>}
      <output aria-live="off" data-room={room}>
        {room ? <span>{printed}</span> : printed}
      </output>
      {label && sign}
    </p>
  )
}
