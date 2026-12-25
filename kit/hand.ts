import { flushSync } from 'react-dom'

/** What the reader's finger or mouse is doing, anywhere on the page. Read it in handlers and effects only. */
export const hand = {
  /** A finger or a mouse button is down. */
  down: false,
  /** The same, but until every event of the release has gone by. Firefox sets a slider once more after the pointer is up. */
  pointing: false,
}

// This file runs on the server too, where there is no reader.
if (typeof document === 'object') {
  const held = new Set<number>()
  for (const type of ['pointerdown', 'pointerup', 'pointercancel'] as const)
    addEventListener(
      type,
      ({ pointerId, button, target }) => {
        // The right button opens a menu, and then its release may never arrive.
        if (type !== 'pointerdown') held.delete(pointerId)
        else if (button === 0) held.add(pointerId)
        hand.down = held.size > 0
        if (hand.down) hand.pointing = true
        else setTimeout(() => (hand.pointing = hand.down))
        // A number under a finger that is still down goes to its new value at once. styles/motion.css turns it otherwise.
        if (hand.down) (target as Element).closest?.('.figure')?.setAttribute('data-hand', '')
        else for (const figure of document.querySelectorAll('[data-hand]')) figure.removeAttribute('data-hand')
      },
      true,
    )
  addEventListener('keydown', () => (hand.pointing = false), true)
}

/**
 * Makes a change and draws it at once, with nothing settling into place. For a handle's own moves, which have to show in
 * the same frame, and for Reset.
 */
export function atOnce(change: () => void) {
  const { down } = hand
  hand.down = true
  flushSync(change)
  hand.down = down
}
