export interface Touch {
  control: HTMLInputElement | HTMLTextAreaElement | HTMLButtonElement
  value: string
  checked?: boolean
}

declare global {
  interface Window {
    figureTouches: Touch[]
  }
}

// Part of the script in shell.ts, which is inline in <head>, so it runs ahead of everything that can be slow to arrive.
// It notes what the reader does to a figure that is not live yet, in order, and islands.tsx does it again once it is.
const touches: Touch[] = (window.figureTouches = [])

for (const [type, selector] of [
  ['input', 'input, textarea'],
  ['click', 'button'],
] as const)
  addEventListener(
    type,
    ({ target }) => {
      const control = (target as Element).closest?.<HTMLInputElement>(selector)
      if (!control?.closest('[data-figure]:not([data-live])')) return
      // A drag along a slider sends an event for every step. Only where it ended matters.
      if (type === 'input' && touches.at(-1)?.control === control) touches.pop()
      touches.push({ control, value: control.value, checked: control.checked })
    },
    true,
  )
