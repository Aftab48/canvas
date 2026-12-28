import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from 'react'
import { kit } from '@/strings/en'
import { useAnnouncer, type Words } from './announce'
import { watchArrivals } from './arrivals'
import { Balloon } from './Balloon'
import { FigureContext } from './context'
import { atOnce } from './hand'
import { figureId } from './ids'

export interface KeyItem {
  /** A balloon, the balloons from one number to another, or a small drawn mark. */
  mark: number | readonly [from: number, to: number] | ReactNode
  text: ReactNode
  /** 'narrow' hides the line from 700 px, where the drawing prints the name itself. */
  when?: 'narrow'
  /** The part is not on the drawing at the moment. The line goes invisible and keeps its room. */
  gone?: boolean
  /** The form of this line that takes the most room, where its mark or text changes with the state. Its height is kept. */
  room?: Pick<KeyItem, 'mark' | 'text'>
}

export interface FigureProps extends Words {
  number: number
  title: string
  caption: string
  /** The figure at rest, in two to five plain sentences, for a reader who cannot see it. */
  description: string
  /** Puts the exact default state back. The figure then moves the focus to its first control. */
  onReset: () => void
  /** The <Stage>. */
  children: ReactNode
  controls?: ReactNode
  readouts?: ReactNode
  /** The figure's longest captions, so that nothing below moves when the caption changes. */
  captionRoom?: readonly string[]
  keyItems?: readonly KeyItem[]
  /** 'narrow' hides the whole key from 700 px. */
  keyWhen?: 'narrow'
  /** One plain line under the key: what the figure rests on, or leaves out. */
  note?: ReactNode
  resetLabel?: string
  /** For a figure outside an essay: no rules, no number and no title line. The title becomes its accessible name. */
  bare?: boolean
  /** Instead of figure-<number>, for an address of its own. */
  id?: string
  ref?: Ref<HTMLElement>
}

const range = ([from, to]: readonly [number, number]) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const isRange = (mark: unknown): mark is readonly [number, number] =>
  Array.isArray(mark) && mark.length === 2 && mark.every((end) => typeof end === 'number')

/** The first control a reader can use, the checked one if it is a radio button. Handles on the stage come before the rest. */
function firstControl(figure: HTMLElement) {
  const controls = [...figure.querySelectorAll<HTMLInputElement>('[role=slider], input, textarea, button')].filter(
    (control) => !control.matches('.figure-reset, .figure-reset-plain, :disabled, [aria-disabled=true]') && control.getClientRects().length > 0,
  )
  const first = controls[0]
  return controls.find((control) => first?.type === 'radio' && control.name === first.name && control.checked) ?? first
}

/** The frame around every figure. */
export function Figure({
  number,
  title,
  caption,
  description,
  onReset,
  children,
  controls,
  readouts,
  captionRoom = [],
  keyItems,
  keyWhen,
  note,
  resetLabel = kit.reset,
  bare = false,
  id = figureId(number),
  ref,
  ...words
}: FigureProps) {
  const root = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => root.current!)
  const [resets, setResets] = useState(0)
  const byPointer = useRef(false)
  const { region, tell } = useAnnouncer({ ...words, caption })
  const parts = useMemo(() => ({ number, root, resets, tell }), [number, resets, tell])

  // After the default state is back on the page, because until then the first control may be disabled or unchecked.
  // A reader who tapped Reset is looking at the drawing, so the page stays where it is. With a key it goes to the control.
  useLayoutEffect(() => {
    if (resets) firstControl(root.current!)?.focus({ preventScroll: byPointer.current })
  }, [resets])

  useEffect(() => watchArrivals(root.current!), [])

  const reset = (
    <button
      type="button"
      className={bare ? 'figure-reset-plain needs-js' : 'figure-reset needs-js'}
      onClick={(event) => {
        // A key counts no clicks.
        byPointer.current = event.detail > 0
        atOnce(() => {
          onReset()
          setResets((count) => count + 1)
        })
      }}
    >
      {resetLabel}
    </button>
  )

  return (
    <figure
      ref={root}
      className={bare ? 'figure figure-bare' : 'figure'}
      id={id}
      {...(bare ? { 'aria-label': title } : { 'aria-labelledby': `${id}-title` })}
    >
      {!bare && (
        <div className="figure-head">
          <h3 className="figure-title" id={`${id}-title`}>
            <span className="figure-number">{kit.figure(number)}</span> {title}
          </h3>
          {reset}
        </div>
      )}
      {/* The drawings take this as their name, so it is spoken once and shown to nobody. */}
      <div hidden id={figureId(number, 'description')}>
        {description}
      </div>
      <FigureContext value={parts}>
        {children}
        {(controls || readouts) && (
          <div className="figure-panel">
            {controls && <div className="figure-controls needs-js">{controls}</div>}
            {readouts && <div className="figure-readouts">{readouts}</div>}
          </div>
        )}
      </FigureContext>
      <figcaption className="figure-legend">
        <div className="caption-place">
          <p className="figure-caption">{caption}</p>
          {captionRoom.map((longest) => (
            <div key={longest} className="figure-caption caption-room" aria-hidden="true">
              {longest}
            </div>
          ))}
        </div>
        {keyItems && (
          <ol className={keyWhen === 'narrow' ? 'figure-key key-narrow' : 'figure-key'}>
            {keyItems.map(({ mark, text, when, gone, room }, i) => (
              <li key={i} className={[gone && 'key-gone', when === 'narrow' && 'key-narrow', room && 'key-roomy'].filter(Boolean).join(' ') || undefined}>
                {room ? (
                  <>
                    <span className="key-line">{keyLine(mark, text)}</span>
                    <span className="key-line key-room" aria-hidden="true">
                      {keyLine(room.mark, room.text)}
                    </span>
                  </>
                ) : (
                  keyLine(mark, text)
                )}
              </li>
            ))}
          </ol>
        )}
        {note && <p className="figure-note">{note}</p>}
      </figcaption>
      {bare && reset}
      <div ref={region} className="visually-hidden" role="status" aria-live="polite" />
    </figure>
  )
}

/** One line of the key: its mark, then its words. */
const keyLine = (mark: KeyItem['mark'], text: ReactNode) => (
  <>
    <span className="key-mark">
      {typeof mark === 'number' ? <Balloon n={mark} /> : isRange(mark) ? range(mark).map((n) => <Balloon key={n} n={n} />) : mark}
    </span>
    <span>{text}</span>
  </>
)
