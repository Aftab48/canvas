import { frontPolygon } from '@/kit/front'
import { tokenMs } from '@/kit/tokenMs'

declare global {
  interface Window {
    /** Makes a change to the whole page and brings the new page up over the old one, like a figure. */
    turnPage?: (change: () => void) => void
  }
}

const root = document.documentElement

window.turnPage = (change) => {
  if (!document.startViewTransition || !tokenMs('--t-travel')) return change()
  // Before the browser takes its picture: the page turns as one sheet, with nothing on it that moves by itself.
  root.dataset.turning = ''
  const { ready, finished } = document.startViewTransition(change)
  ready
    .then(() =>
      root.animate(
        { clipPath: [frontPolygon({ width: innerWidth, height: innerHeight }, 0), frontPolygon({ width: innerWidth, height: innerHeight }, 1)] },
        {
          duration: tokenMs('--t-travel'),
          easing: getComputedStyle(root).getPropertyValue('--ease-pass').trim(),
          pseudoElement: '::view-transition-new(root)',
        },
      ),
    )
    // A second choice before the first is through: the browser shows the new page at once.
    .catch(() => {})
  void finished.finally(() => delete root.dataset.turning)
}

// A browser skips the change of page when nobody can see it, and Firefox writes that down as an error unless it is heard.
const mayBeSkipped = (transition: ViewTransition | null | undefined) => transition?.ready.catch(() => {})
addEventListener('pageswap', ({ viewTransition }) => void mayBeSkipped(viewTransition))

// From the contents page the essay's still has become the sheet of its first figure, which is therefore printed already.
addEventListener('pagereveal', ({ viewTransition }) => {
  void mayBeSkipped(viewTransition)
  const { from } = window.navigation?.activation ?? {}
  if (viewTransition && from?.url && new URL(from.url).pathname === '/') root.dataset.carried = ''
})
