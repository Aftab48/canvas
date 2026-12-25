import { Component, Fragment, type ComponentType, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { hydrateRoot, type Root } from 'react-dom/client'
import type { Figures } from '@/kit/FigureSlot'
import type { Touch } from './early'
import { enhance } from './enhancers'
import { ensure, persist } from './files'

/**
 * Resolves once the slot is within one screen of the viewport. One that is there already is found by measuring it,
 * because an observer says nothing until the browser draws its next frame, and a browser that has only just started can
 * take its time over that. A figure that slept in front of its reader until they scrolled has been seen once.
 */
const nearViewport = (slot: Element) =>
  new Promise<void>((resolve) => {
    const { top, bottom } = slot.getBoundingClientRect()
    if (top < innerHeight * 2 && bottom > -innerHeight) return resolve()
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        observer.disconnect()
        resolve()
      },
      { rootMargin: '100% 0px' },
    )
    observer.observe(slot)
  })

/**
 * Fetches a figure's code once the reader is near it. If that fails, because a phone lost its signal halfway down an
 * essay, the drawing in the HTML stays as it is and the next try comes a little later. scripts/islands.mjs lists the
 * files in data-needs.
 */
const codeFor = (slot: HTMLElement, load: Figures[string]) =>
  persist(async (firstTry) => {
    await nearViewport(slot)
    await ensure(slot.dataset.needs!, firstTry)
    return (await load()).default
  }, console.error)

/**
 * How long a press still counts, in milliseconds. A Play button pressed long before its figure woke would start motion
 * that the reader no longer expects. A changed value has no such limit, because it only makes the figure agree with
 * the control the reader is looking at.
 */
const PRESS_LASTS = 3000

/** The value a control had in the server's HTML. */
const servedValue = (control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) =>
  control instanceof HTMLSelectElement
    ? ([...control.options].find((option) => option.defaultSelected) ?? control.options[0])?.value ?? ''
    : control.defaultValue

/**
 * What the reader did to this figure before its code arrived, in order. The inputs go back to the values the server
 * wrote, because that is the state React is about to start from.
 */
function takeTouches(slot: HTMLElement): Omit<Touch, 'at'>[] {
  const isBox = ({ type }: Touch['control']) => type === 'radio' || type === 'checkbox'
  // All are read before any is put back, because setting one radio changes the others.
  const changed = [...slot.querySelectorAll<HTMLInputElement>('input, textarea, select')]
    .filter((control) =>
      isBox(control) ? control.checked !== control.defaultChecked : control.value !== servedValue(control),
    )
    .map((control) => ({ control, value: control.value, checked: control.checked }))
  for (const { control } of changed)
    if (isBox(control)) control.checked = control.defaultChecked
    else control.value = servedValue(control)

  const isStale = ({ control, at }: Touch) => control instanceof HTMLButtonElement && Date.now() - at > PRESS_LASTS
  const touches = window.figureTouches.filter((touch) => slot.contains(touch.control) && !isStale(touch))
  // A browser may also fill inputs in by itself, after a reload or on Back. No event says so.
  const restored = changed.filter(({ control }) => !touches.some((touch) => touch.control === control))
  return [...restored, ...touches]
}

function replay({ control, value, checked }: Omit<Touch, 'at'>) {
  if (control instanceof HTMLButtonElement) control.click()
  else if (control.type === 'radio' || control.type === 'checkbox') {
    if ((control as HTMLInputElement).checked !== checked) control.click()
  } else {
    // React watches the value property of each input it runs, and ignores an event whose value it has already seen.
    // Going through the prototype hides the change from it until the event arrives.
    Reflect.set(Object.getPrototypeOf(control), 'value', value, control)
    // A browser sends both, and React listens to the second for a select. It ignores the second for the others.
    for (const type of ['input', 'change']) control.dispatchEvent(new Event(type, { bubbles: true }))
  }
}

/** Starts a figure again from its default state after an error inside it, and gives up at the third. */
class Contained extends Component<{ children: ReactNode; onGiveUp: () => void }> {
  state = { failed: false, errors: 0 }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    const errors = this.state.errors + 1
    if (errors < 3) this.setState({ failed: false, errors })
    else this.props.onGiveUp()
  }

  render() {
    return !this.state.failed && <Fragment key={this.state.errors}>{this.props.children}</Fragment>
  }
}

function hydrate(slot: HTMLElement, Figure: ComponentType) {
  const touches = takeTouches(slot)
  const still = slot.innerHTML
  let root: Root

  // Back to what a reader without JavaScript sees. React cannot be unmounted from inside its own update.
  const giveUp = () =>
    queueMicrotask(() => {
      root.unmount()
      slot.innerHTML = still
      for (const control of slot.querySelectorAll('.needs-js')) control.remove()
      delete slot.dataset.live
    })

  // All in one go, so that no event can fall between the figure being asleep and being live.
  flushSync(() => {
    root = hydrateRoot(
      slot,
      <Contained onGiveUp={giveUp}>
        <Figure />
      </Contained>,
    )
  })
  slot.dataset.live = 'true'
  for (const touch of touches) flushSync(() => replay(touch))
}

/** Brings every figure on the page to life as the reader comes near it. */
export function start(figures: Figures) {
  for (const slot of document.querySelectorAll<HTMLElement>('[data-figure]'))
    void codeFor(slot, figures[slot.dataset.figure!]!).then((Figure) => hydrate(slot, Figure))
  enhance()
}
