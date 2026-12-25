import { useFigure } from './context'
import { figureId, slug } from './ids'
import { vars } from './style'

export interface Option<T extends string> {
  value: T
  text: string
  /** The accessible name, when the text is only a sign: "Negative" for "−". */
  label?: string
  disabled?: boolean
}

export interface ChoiceProps<T extends string> {
  /** What is being chosen. */
  label: string
  /** What a screen reader calls the group, where the label is too short for it: "Sign of the patient" for "Sign". */
  spoken?: string
  /** Two to five. */
  options: readonly Option<T>[]
  /** Null while nothing is chosen. */
  value: T | null
  onChange: (value: T) => void
  /** A line under the row. It keeps its height when it is empty. */
  help?: string
  /** The longest help there can be, if that takes more than one line. Its room is kept. */
  room?: string
  /** For its id. Give one if the label changes, or if two choices of a figure have the same label and no `spoken`. */
  name?: string
}

/** One of two to five options: radio buttons in a row. */
export function Choice<T extends string>({
  label,
  spoken,
  options,
  value,
  onChange,
  help,
  room,
  name = slug(spoken ?? label),
}: ChoiceProps<T>) {
  const { number } = useFigure()
  const group = figureId(number, name)
  const isTight = options.length > 3
  const hasLine = help !== undefined || room !== undefined
  return (
    <fieldset className="choice" aria-label={spoken} aria-describedby={hasLine ? `${group}-help` : undefined}>
      <legend>{label}</legend>
      <div className={isTight ? 'choice-row choice-tight' : 'choice-row'} style={isTight ? vars({ '--options': options.length }) : undefined}>
        {options.map((option) => (
          <label key={option.value}>
            <input
              type="radio"
              name={group}
              value={option.value}
              checked={option.value === value}
              disabled={option.disabled}
              aria-label={option.label}
              onChange={() => onChange(option.value)}
            />
            <span>{option.text}</span>
          </label>
        ))}
      </div>
      {hasLine && (
        <p className="control-help" id={`${group}-help`} data-room={room}>
          <span>{help}</span>
        </p>
      )}
    </fieldset>
  )
}
