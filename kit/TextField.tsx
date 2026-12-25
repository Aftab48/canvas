import { useState } from 'react'
import { useFigure } from './context'
import { figureId, slug } from './ids'
import { Cross } from './Mark'

export interface TextFieldProps {
  /** What goes in. */
  label: string
  value: string
  /** Every change, letter by letter, for the figure to clean, to store and to draw. */
  onChange: (text: string) => void
  /** The line under the field, such as its limit. */
  hint?: string
  /** What is wrong with the text. It takes the place of the hint. */
  error?: string
  /** The longest hint or error there can be, if that takes more than one line. Its room is kept. */
  room?: string
  maxLength?: number
  /** Which keyboard a phone shows. */
  inputMode?: 'text' | 'numeric' | 'decimal' | 'email'
  /** For its id, if two controls of a figure have the same label. */
  name?: string
}

/**
 * A line of text to type. The browser keeps out of it: nothing is corrected, filled in or given a capital.
 *
 * Most phone keyboards compose, which means that they hold on to the word being typed and go wrong if somebody changes
 * the field under them. So the field shows the raw text until the word is done, whatever the figure makes of it.
 *
 * The caret stays where the reader is typing when the figure drops or changes a character, such as the curly
 * apostrophe a phone puts in by itself.
 */
export function TextField({ label, value, onChange, hint, error, room, maxLength, inputMode, name = slug(label) }: TextFieldProps) {
  const { number, resets } = useFigure()
  const id = figureId(number, name)
  /** The raw text of a word that isn't done. Reset throws it away, because an iPhone may leave the keyboard open. */
  const [draft, setDraft] = useState<{ text: string; resets: number } | null>(null)
  const hasLine = hint !== undefined || error !== undefined || room !== undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        type="text"
        id={id}
        value={draft?.resets === resets ? draft.text : value}
        maxLength={maxLength}
        inputMode={inputMode}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-invalid={error ? true : undefined}
        aria-describedby={hasLine ? `${id}-hint` : undefined}
        onChange={(event) => {
          const field = event.target
          const text = field.value
          const composing = (event.nativeEvent as InputEvent).isComposing
          setDraft(composing ? { text, resets } : null)
          onChange(text)
          if (composing) return
          // When the figure hands back a cleaned text, a browser puts the caret at the end, and the next letter of
          // somebody typing in the middle would land there. The caret goes back to its place: what stood to its
          // right still does. By this microtask React has put the cleaned text into the field.
          const right = text.slice(field.selectionStart ?? text.length)
          queueMicrotask(() => {
            if (field.value === text || document.activeElement !== field) return
            const kept = field.value.endsWith(right) ? field.value.length - right.length : text.length - right.length
            const caret = Math.min(kept, field.value.length)
            field.setSelectionRange(caret, caret)
          })
        }}
        // Every letter of the word has been through onChange already.
        onCompositionEnd={() => setDraft(null)}
      />
      {hasLine && (
        <p className="control-help" id={`${id}-hint`} data-room={room}>
          <span>
            {error ? (
              <>
                <Cross /> {error}
              </>
            ) : (
              hint
            )}
          </span>
        </p>
      )}
    </div>
  )
}
