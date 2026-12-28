import { tokenMs } from '@/kit/tokenMs'

/**
 * Prints each figure the first time the reader gets to it, and lets its handle make one small move afterwards. All of the
 * motion is in styles/motion.css. This only says when, in `data-print` on the figure's slot:
 *
 *   (none)     since the page loaded: a figure on the first screen, which the stylesheet starts by itself
 *   waiting    off the screen and not seen yet
 *   printing   for 800 ms
 *   inviting   for 700 ms, twice at most, and only if nobody has touched the figure
 *   printed    the rest of the time
 */
export function print() {
  const length = tokenMs('--t-spot') + tokenMs('--t-move')
  // Reduced motion.
  if (!length) return
  const seen = new Map<Element, HTMLElement>()
  const inView = new Set<HTMLElement>()

  const after = (token: `--t-${string}`) => new Promise((resolve) => setTimeout(resolve, tokenMs(token)))

  async function run(slot: HTMLElement) {
    await new Promise((resolve) => setTimeout(resolve, length))
    slot.dataset.print = 'printed'
    for (const wait of ['--t-wait', '--t-wait-again'] as const) {
      await after(wait)
      // A handle that would not answer yet is no invitation.
      if (slot.dataset.touched !== undefined) return
      if (!slot.dataset.live || !inView.has(slot) || document.hidden) continue
      slot.dataset.print = 'inviting'
      await after('--t-nudge')
      slot.dataset.print = 'printed'
    }
  }

  // A figure is reached once it is a fifth of the window clear of the lower edge, so that the reader sees it from the start.
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting, boundingClientRect: { top, bottom } } of entries) {
        const slot = seen.get(target)!
        if (isIntersecting) inView.add(slot)
        else inView.delete(slot)
        const state = slot.dataset.print
        if (state === undefined && !started.has(slot)) {
          started.add(slot)
          if (bottom > 0 && top < innerHeight) void run(slot)
          else slot.dataset.print = 'waiting'
        } else if (state === 'waiting' && isIntersecting) {
          slot.dataset.print = 'printing'
          void run(slot)
        }
      }
    },
    { rootMargin: '-10% 0px -20%' },
  )
  const started = new Set<HTMLElement>()
  for (const slot of document.querySelectorAll<HTMLElement>('[data-figure]')) {
    const stage = slot.querySelector('.figure-stage')
    if (!stage) continue
    seen.set(stage, slot)
    observer.observe(stage)
  }
}
