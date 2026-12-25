import { Component, Fragment, type ComponentType, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { hydrateRoot, type Root } from 'react-dom/client'
import type { Figures } from '@/kit/FigureSlot'
import type { Touch } from './early'
import { enhance } from './enhancers'

const FIRST_WAIT = 1000
const LONGEST_WAIT = 16_000

/** Resolves once the slot is within one screen of the viewport. */
const nearViewport = (slot: Element) =>
  new Promise<void>((resolve) => {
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

/** Asks for a file the way an import does, so that the import which follows does not ask again. */
const preload = (file: string) =>
  new Promise<unknown>((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'modulepreload'
    link.href = file
    link.onload = resolve
    link.onerror = () => reject(new Error(`${file} did not load`))
    document.head.append(link)
  })

/** Asks for a file as plain data. Unlike a preload in Firefox or an import in Safari, this can fail and be repeated. */
async function download(file: string) {
  // Past the browser's cache, which can hold a 404 for the year that vercel.json gives every address in /_islands/.
  const response = await fetch(file, { cache: 'no-cache' })
  if (!response.ok) throw new Error(`${file} answered ${response.status}`)
  await response.arrayBuffer()
}

/**
 * Fetches a figure's code once the reader is near it. If that fails, because a phone lost its signal halfway down an
 * essay, the drawing in the HTML stays as it is and the next try comes a little later.
 *
 * Every file is known to be there before anything is imported, because Safari never asks again for a file that failed
 * once while another module was importing it. scripts/islands.mjs lists the files in data-needs.
 */
async function codeFor(slot: HTMLElement, load: Figures[string]) {
  const canPreload = document.createElement('link').relList.supports('modulepreload')
  for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
    await nearViewport(slot)
    try {
      const get = canPreload && wait === FIRST_WAIT ? preload : download
      await Promise.all(slot.dataset.needs!.split(' ').map(get))
      return (await load()).default
    } catch (error) {
      console.error(error)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

/**
 * What the reader did to this figure before its code arrived, in order. The inputs go back to the values the server
 * wrote, because that is the state React is about to start from.
 */
function takeTouches(slot: HTMLElement): Touch[] {
  const isBox = ({ type }: Touch['control']) => type === 'radio' || type === 'checkbox'
  // All are read before any is put back, because setting one radio changes the others.
  const changed = [...slot.querySelectorAll<HTMLInputElement>('input, textarea')]
    .filter((control) =>
      isBox(control) ? control.checked !== control.defaultChecked : control.value !== control.defaultValue,
    )
    .map((control) => ({ control, value: control.value, checked: control.checked }))
  for (const { control } of changed)
    if (isBox(control)) control.checked = control.defaultChecked
    else control.value = control.defaultValue

  const touches = window.figureTouches.filter(({ control }) => slot.contains(control))
  // A browser may also fill inputs in by itself, after a reload or on Back. No event says so.
  const restored = changed.filter(({ control }) => !touches.some((touch) => touch.control === control))
  return [...restored, ...touches]
}

function replay({ control, value, checked }: Touch) {
  if (control instanceof HTMLButtonElement) control.click()
  else if (control.type === 'radio' || control.type === 'checkbox') {
    if ((control as HTMLInputElement).checked !== checked) control.click()
  } else {
    // React watches the value property of each input it runs, and ignores an event whose value it has already seen.
    // Going through the prototype hides the change from it until the event arrives.
    Reflect.set(Object.getPrototypeOf(control), 'value', value, control)
    control.dispatchEvent(new Event('input', { bubbles: true }))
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
