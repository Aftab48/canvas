import { hand } from './hand'
import { timing } from './motion'

/**
 * What comes into a live figure is seen to come, each kind of thing in its own way. A class says which kind it is, and a
 * figure does no more than draw it:
 *
 *   live       the yellow: there at once, out of register, and pulled home
 *   registers  an ink plate added to a print: the same, from the other side
 *   drawn      a stroke that is struck, on a path with pathLength="1"
 *   laying     a stroke in a mask, which uncovers what is laid along it, on a path with pathLength="1"
 *   ruled      a group whose hatching and cross are ruled in; so is each shape in a <Hatch>
 *   wheels     a number, whose figures are turned to their new values
 *
 * It watches the page and not React, so nothing at rest carries a style for it. That matters: a clip on each of the
 * hundred figures and hatchings of an essay made every move of a finger on figure 1 take a third longer to paint.
 *
 * Under a finger that is down a change is simply there, in the same frame. The hand is the motion then, and a part that ran
 * on behind it would cost the next move its paint. There is one exception, once for each press: the first hatching, with the
 * signs that come with it, is ruled in, because that is the moment something failed. The verdict's own sign always is.
 */
export function watchArrivals(figure: HTMLElement) {
  const still = matchMedia('(prefers-reduced-motion: reduce)')
  /** The press during which something was seen to fail. */
  let failed = 0
  const observer = new MutationObserver((changes) => {
    if (still.matches) return
    const kinds = !hand.down ? ANY : failed === hand.presses ? VERDICT : FAILURE
    for (const { type, target, oldValue, addedNodes, removedNodes } of changes) {
      const number = type === 'characterData' ? target.parentElement : target
      if (number instanceof HTMLElement && number.matches('.wheels')) {
        // React writes into the text, or puts another in its place while something lies over it.
        const before = oldValue ?? [...removedNodes].find((node) => node instanceof Text)?.data
        if (before !== undefined) turn(number, before)
        continue
      }
      for (const node of addedNodes) {
        if (!(node instanceof Element) || node.matches('.stage-old, .stage-layout')) continue
        const parts = [node, ...node.querySelectorAll(kinds)].filter((part) => part.matches(kinds))
        parts.forEach(arrive)
        if (hand.down && parts.some((part) => !part.matches(VERDICT))) failed = hand.presses
      }
    }
  })
  observer.observe(figure, { childList: true, characterData: true, characterDataOldValue: true, subtree: true })
  return () => observer.disconnect()
}

const VERDICT = '.readout .drawn'
const FAILURE = '.mark .drawn, .ruled, .hatched > *'
const ANY = `.live, .registers, .drawn, .laying, ${FAILURE}`

function arrive(part: Element) {
  const is = (kind: string) => part.classList.contains(kind)
  if (is('ruled')) rule(part)
  else if (part.parentElement?.classList.contains('hatched')) {
    if (!part.closest('.ruled')) rule(part)
  } else if (is('drawn')) strike(part)
  else if (is('live')) register(part, -0.6, '--t-quick')
  else if (is('registers')) register(part, 1, '--t-move')
  else if (is('laying')) part.animate({ strokeDasharray: ['1 1.1', '1 1.1'], strokeDashoffset: [1, 0] }, timing('--t-travel', '--ease-pass'))
}

/** From out of register, up and to the left or the other way, to its place. In a scaled group --unit is its scale. */
function register(part: Element, way: number, token: `--t-${string}`) {
  const off = `calc(var(--register) / var(--unit, 1) * ${way})`
  part.animate({ transform: [`translate(${off}, ${off})`, 'none'] }, timing(token))
}

/**
 * The dash is longer than the path, whose length counts as 1, because a browser measures dashes on the screen and a drawing
 * can be up to 1.4 times its size there. The second arm of a cross waits for the first.
 */
function strike(part: Element) {
  const isSecond = part.previousElementSibling?.classList.contains('drawn')
  part.animate(
    { strokeDasharray: ['1.4 1.4', '1.4 1.4'], strokeDashoffset: [1.4, 0] },
    { ...timing('--t-move'), delay: isSecond ? timing('--t-quick').duration : 0, fill: 'backwards' },
  )
}

/** Line by line: the edge that uncovers the hatching lies along its lines, so no line is ever seen cut. */
function rule(part: Element) {
  const isPlain = part.parentElement?.classList.contains('hatched-plain')
  const [near, far] = isPlain ? [105, -115] : [-5, 215]
  part.animate(
    { clipPath: [`polygon(${near}% -5%, ${near}% -5%, ${near}% -5%)`, `polygon(${near}% -5%, ${far}% -5%, ${near}% 215%)`] },
    timing('--t-move'),
  )
}

/**
 * Lays the new number over itself for as long as it turns, with a strip of all ten over each figure that changed, and
 * hides the text under it. Figures are matched from the right, so that 99 and 100 have the same wheel for their ones.
 */
function turn(number: HTMLElement, before: string) {
  const now = number.textContent
  number.querySelector('.turning')?.remove()
  number.removeAttribute('data-turning')
  // Turned in one line or not at all.
  if (hand.down || number.getClientRects().length > 1) return
  const over = document.createElement('span')
  over.className = 'turning'
  over.ariaHidden = 'true'
  const wheels: (readonly [HTMLElement, from: number, to: number])[] = []
  let still: HTMLElement | null = null
  for (const [i, figure] of [...now].entries()) {
    const was = before.at(i - now.length) ?? ''
    if (/\d/.test(figure) && figure !== was) {
      const wheel = over.appendChild(document.createElement('span'))
      wheel.className = 'wheel'
      wheel.dataset.text = figure
      wheels.push([wheel, Number(was) || 0, Number(figure)])
      still = null
    } else {
      still ??= over.appendChild(document.createElement('span'))
      still.dataset.text = (still.dataset.text ?? '') + figure
    }
  }
  if (!wheels.length) return
  number.setAttribute('data-turning', '')
  number.append(over)
  const time = timing('--t-move')
  const at = (figure: number) => `translateY(${figure * -10}%)`
  for (const [wheel, from, to] of wheels) wheel.animate({ transform: [at(from), at(to)] }, { ...time, pseudoElement: '::after' })
  setTimeout(() => {
    // Unless the number has changed again.
    if (over.parentElement !== number) return
    over.remove()
    number.removeAttribute('data-turning')
  }, time.duration)
}
