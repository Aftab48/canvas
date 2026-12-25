import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { between } from './geometry'
import { hand } from './hand'
import { tokenMs } from './tokenMs'

// Nothing here reads the browser while a figure draws. The first render takes it that motion is allowed and that
// nothing is moving, which is what the server drew.

export { tokenMs }

const reduce = '(prefers-reduced-motion: reduce)'
const watchReduced = (changed: () => void) => {
  const query = matchMedia(reduce)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}

/** Whether the reader has asked for less motion. */
export const useReducedMotion = () =>
  useSyncExternalStore(
    watchReduced,
    () => matchMedia(reduce).matches,
    () => false,
  )

/** Calls `change` whenever an element comes onto the screen or leaves it, also behind another tab. Returns a way to stop. */
function watchScreen(element: Element, change: (isOn: boolean) => void) {
  let isInWindow = true
  const report = () => change(isInWindow && !document.hidden)
  const observer = new IntersectionObserver((entries) => {
    isInWindow = entries.at(-1)!.isIntersecting
    report()
  })
  observer.observe(element)
  document.addEventListener('visibilitychange', report)
  return () => {
    observer.disconnect()
    document.removeEventListener('visibilitychange', report)
  }
}

/** Whether any part of an element is on the screen. True until known. */
export function useOnScreen(element: RefObject<Element | null>) {
  const [isOn, setIsOn] = useState(true)
  useEffect(() => watchScreen(element.current!, setIsOn), [element])
  return isOn
}

/**
 * Runs for the length of a motion token with the site's easing, and reports every frame how far along it is, 0 to 1.
 * With reduced motion the length is 0 and the only report is 1, at once. Returns a way to stop it.
 */
export function glide(token: `--t-${string}`, onFrame: (progress: number) => void, onEnd?: () => void) {
  const length = tokenMs(token)
  if (!length) {
    onFrame(1)
    onEnd?.()
    return () => {}
  }
  // An animation of nothing: the browser works out the easing, and there is no second copy of the curve to keep.
  const easing = getComputedStyle(document.documentElement).getPropertyValue('--ease').trim()
  const timer = document.documentElement.animate(null, { duration: length, easing, fill: 'forwards' })
  let frame = requestAnimationFrame(function step() {
    const isOver = timer.playState === 'finished'
    onFrame(isOver ? 1 : (timer.effect!.getComputedTiming().progress ?? 0))
    if (!isOver) frame = requestAnimationFrame(step)
    else {
      timer.cancel()
      onEnd?.()
    }
  })
  return () => {
    cancelAnimationFrame(frame)
    timer.cancel()
  }
}

/**
 * Numbers that settle into a new value over --t-move: `const shown = useSettled({ x, y, radius })`. They go there at
 * once while the reader drags anything, when a key moves a handle that has no stops, at Reset, with reduced motion, and
 * whenever `now` is true. So does a number that wasn't there before, or was NaN because its thing wasn't on the drawing.
 */
export function useSettled<T extends Record<string, number>>(target: T, now = false): T {
  const [passing, setPassing] = useState<T | null>(null)
  const shown = useRef(target)
  const key = JSON.stringify(target)
  useLayoutEffect(() => {
    const to = JSON.parse(key) as T
    const from = shown.current
    const show = (values: T | null) => {
      shown.current = values ?? to
      setPassing(values)
    }
    if (JSON.stringify(from) === key || now || hand.down) return show(null)
    show(between(from, to, 0) as T)
    return glide('--t-move', (progress) => show(progress < 1 ? (between(from, to, progress) as T) : null))
  }, [key, now])
  return passing ?? target
}

export interface Clock {
  /** Starts from the beginning, or from `from`. Takes milliseconds, which come from data or from tokenMs(). */
  start: (length: number, from?: number) => void
  stop: () => void
}

/**
 * A clock that runs because the reader started it. `onTick` gets the milliseconds gone by, every frame and once more at
 * the very end. `onEnd` hears whether it ran out or stopped because the figure left the screen. With reduced motion
 * there is a single tick, at the end.
 */
export function useClock(
  figure: RefObject<HTMLElement | null>,
  onTick: (elapsed: number) => void,
  onEnd?: (how: 'over' | 'left') => void,
): Clock {
  const latest = useRef({ onTick, onEnd })
  useEffect(() => {
    latest.current = { onTick, onEnd }
  })
  const clock = useMemo(() => {
    let halt = () => {}
    return {
      stop: () => halt(),
      start(length: number, from = 0) {
        halt()
        const end = (how: 'over' | 'left') => {
          halt()
          latest.current.onEnd?.(how)
        }
        if (matchMedia(reduce).matches) {
          latest.current.onTick(length)
          return end('over')
        }
        const began = performance.now() - from
        let frame = requestAnimationFrame(function step() {
          const elapsed = Math.min(performance.now() - began, length)
          latest.current.onTick(elapsed)
          if (elapsed < length) frame = requestAnimationFrame(step)
          else end('over')
        })
        const forget = watchScreen(figure.current!, (isOn) => isOn || end('left'))
        halt = () => {
          halt = () => {}
          cancelAnimationFrame(frame)
          forget()
        }
      },
    }
  }, [figure])
  useEffect(() => clock.stop, [clock])
  return clock
}
