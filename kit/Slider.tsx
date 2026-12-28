import { useRef } from 'react'
import { useFigure } from './context'
import { thousands } from './format'
import { hand } from './hand'
import { figureId, slug } from './ids'
import { Value } from './Value'
import { vars } from './style'

export interface SliderProps {
  /** The quantity. */
  label: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (value: number) => void
  /** What is printed beside the label. It need not follow the thumb. "1,500" if left out. */
  format?: (value: number) => string
  /** What a screen reader says for the value, with its units written out. The printed text if left out. */
  spoken?: (value: number) => string
  unit?: string
  /** The number of spaces between ticks. One for each step if there are 20 or fewer, otherwise 10. */
  ticks?: number
  /** Values that hold the thumb when a pointer comes near. Keys go past them one step at a time. */
  snap?: readonly number[]
  /** For its id, if two controls of a figure have the same label. */
  name?: string
}

/** How near is near, as a share of the whole slider. */
const NEAR = 0.02

/** One value along a scale: a native range input. */
export function Slider({ label, value, min, max, step = 1, onChange, unit, ticks, snap = [], name = slug(label), ...text }: SliderProps) {
  const { number } = useFigure()
  const id = figureId(number, name)
  const steps = Math.round((max - min) / step)
  /** The value when the pointer came down. */
  const before = useRef(value)
  const { format = thousands } = text
  const printed = unit ? `${format(value)}\u00a0${unit}` : format(value)
  return (
    <div className="slider">
      <div className="slider-head">
        <label htmlFor={id}>{label}</label>
        <span className="slider-value" aria-hidden="true">
          <Value text={format(value)} unit={unit} turns />
        </span>
      </div>
      <div className="slider-scale" style={vars({ '--ticks': ticks ?? (steps <= 20 ? steps : 10) })}>
        {snap.map((point) => (
          <span key={point} className="slider-snap" style={vars({ '--at': (point - min) / (max - min) })} />
        ))}
        <input
          type="range"
          id={id}
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={text.spoken?.(value) ?? printed}
          onPointerDown={() => (before.current = value)}
          // A swipe that scrolls the page may start here, and Chrome moves the thumb to the finger before it knows.
          onPointerCancel={() => value !== before.current && onChange(before.current)}
          onChange={(event) => {
            const wanted = Number(event.target.value)
            const held = hand.pointing && snap.find((point) => Math.abs(point - wanted) <= (max - min) * NEAR)
            onChange(typeof held === 'number' ? held : wanted)
          }}
        />
      </div>
    </div>
  )
}
