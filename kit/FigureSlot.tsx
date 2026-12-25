'use client'

import { Activity, Component, Fragment, lazy, useEffect, type ComponentType, type LazyExoticComponent, type ReactNode } from 'react'

export type FigureLoaders = Record<string, () => Promise<{ default: ComponentType }>>

const slotSelector = (id: string) => `[data-figure="${id}"]`

/** Resolves once the figure's slot is within one screen of the viewport. */
function nearViewport(id: string): Promise<void> {
  const slot = document.querySelector(slotSelector(id))
  if (!slot) return Promise.resolve()
  return new Promise((resolve) => {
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
}

/**
 * Fetches a figure's code once the reader is near it. If that fails, because a phone lost its signal halfway down an
 * essay, the drawing in the HTML stays as it is and the next try comes a little later. A rejected promise here would
 * replace the whole essay with Next's error page.
 */
async function loadWhenNear(id: string, load: FigureLoaders[string]) {
  for (let wait = 1000; ; wait *= 2) {
    await nearViewport(id)
    try {
      return await load()
    } catch (error) {
      console.error(error)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}

/**
 * An error inside a figure would also climb to Next's error page. This starts the figure again from its default state
 * instead, and leaves it out after the third error.
 */
class Contained extends Component<{ children: ReactNode }> {
  state = { failed: false, errors: 0 }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch() {
    const errors = this.state.errors + 1
    if (errors < 3) this.setState({ failed: false, errors })
  }

  render() {
    return !this.state.failed && <Fragment key={this.state.errors}>{this.props.children}</Fragment>
  }
}

/**
 * A reader on a slow connection can move a slider before the figure's code arrives. React then starts from the
 * default state and leaves the slider where it is, so the two disagree. This sends the change through again.
 */
function replay(input: HTMLInputElement) {
  if (input.type === 'radio' || input.type === 'checkbox') {
    const missed = input.checked !== input.defaultChecked && (input.checked || input.type === 'checkbox')
    if (!missed) return
    input.checked = !input.checked
    input.click()
  } else if (input.value !== input.defaultValue) {
    const { value } = input
    // React ignores an event whose value it has already seen. Setting the old value in the usual way and the
    // new one through the prototype hides the second change from it until the event arrives.
    input.value = input.defaultValue
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  }
}

/** Sits beside the figure, so its effect runs as the figure hydrates. */
function CatchUp({ id }: { id: string }) {
  useEffect(() => {
    document.querySelectorAll<HTMLInputElement>(`${slotSelector(id)} input`).forEach(replay)
  }, [id])
  return null
}

/**
 * Makes a component that shows any figure in `loaders` by its id, such as "qr-code/3".
 *
 * The page's HTML already holds the figure in its default state. The browser fetches the figure's code only
 * when the reader is within a screen of it, and React then takes over the HTML that is there.
 *
 * The boundary is Activity, not Suspense, on purpose. Both let React hydrate their content later, but once a page
 * holds more than about 12 kB of figures React writes the content of a Suspense boundary at the end of the document
 * and moves it into place with a script, which leaves an empty space for a reader without JavaScript.
 *
 * Figures that share state need care. If the value of a context above this changes while some figure below is still
 * asleep, React holds back the whole update, so the figure in the reader's hand stops responding. Put a store in the
 * context whose identity never changes, and read it with useSyncExternalStore.
 */
export function lazyFigure(loaders: FigureLoaders) {
  const figures = new Map<string, LazyExoticComponent<ComponentType>>()
  for (const [id, load] of Object.entries(loaders)) {
    figures.set(
      id,
      lazy(() => (typeof document === 'undefined' ? load() : loadWhenNear(id, load))),
    )
  }

  return function LazyFigure({ id }: { id: string }) {
    const Figure = figures.get(id)
    if (!Figure) throw new Error(`No figure is registered as "${id}". Add it to the loaders file.`)
    return (
      <div className="figure-slot" data-figure={id}>
        <Activity>
          <Contained>
            <Figure />
            <CatchUp id={id} />
          </Contained>
        </Activity>
      </div>
    )
  }
}
