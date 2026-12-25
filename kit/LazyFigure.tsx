'use client'

import { Activity, lazy, useEffect, type ComponentType, type LazyExoticComponent } from 'react'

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
 */
export function lazyFigure(loaders: FigureLoaders) {
  const figures = new Map<string, LazyExoticComponent<ComponentType>>()
  for (const [id, load] of Object.entries(loaders)) {
    figures.set(
      id,
      lazy(async () => {
        if (typeof document !== 'undefined') await nearViewport(id)
        return load()
      }),
    )
  }

  return function LazyFigure({ id }: { id: string }) {
    const Figure = figures.get(id)
    if (!Figure) throw new Error(`No figure is registered as "${id}". Add it to the loaders file.`)
    return (
      <div className="figure-slot" data-figure={id}>
        <Activity>
          <Figure />
          <CatchUp id={id} />
        </Activity>
      </div>
    )
  }
}
