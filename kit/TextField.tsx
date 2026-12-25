import { useFigure } from './context'
import { figureId, slug } from './ids'
import { Cross } from './Mark'

export interface TextFieldProps {
  /** What goes in. */
  label: string
  value: string
  /**
   * Every change. While `composing` is true an input method is still at work on the last letters, so store the text as it
   * is; clean it when the same text comes again with `composing` false.
   */
  onChange: (text: string, composing: boolean) => void
  /** The line under the field, such as its limit. */
  hint?: string
  /** What is wrong with the text. It takes the place of the hint. */
  error?: string
  maxLength?: number
  /** Which keyboard a phone shows. */
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email'
  name?: string
}

/** A line of text to type. The browser keeps out of it: nothing is corrected, filled in or given a capital. */
export function TextField({ label, value, onChange, hint, error, maxLength, inputMode, name = slug(label) }: TextFieldProps) {
  const id = figureId(useFigure().number, name)
  const hasLine = hint !== undefined || error !== undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        type="text"
        id={id}
        value={value}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={hasLine ? `${id}-hint` : undefined}
        onChange={(event) => onChange(event.target.value, (event.nativeEvent as InputEvent).isComposing === true)}
        onCompositionEnd={(event) => onChange(event.currentTarget.value, false)}
      />
      {hasLine && (
        <p className="control-help" id={`${id}-hint`}>
          {error ? (
            <>
              <Cross /> {error}
            </>
          ) : (
            hint
          )}
        </p>
      )}
    </div>
  )
}
