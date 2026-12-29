import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFigure, useStage } from './context'
import { frontPolygon } from './front'
import { between, type Point } from './geometry'
import { hand } from './hand'
import { tokenMs, tokenOf } from './tokenMs'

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

/** What element.animate() needs to run for the length of a motion token, on the site's easing or another one. */
export const timing = (token: `--t-${string}`, ease: `--${string}` = '--ease') => ({
  duration: tokenMs(token),
  easing: tokenOf(ease),
})

/**
 * Runs for the length of a motion token with the site's easing, and reports every frame how far along it is, 0 to 1.
 * With reduced motion the length is 0 and the only report is 1, at once. Returns a way to stop it.
 */
export function glide(token: `--t-${string}`, onFrame: (progress: number) => void, onEnd?: () => void) {
  const { duration, easing } = timing(token)
  if (!duration) {
    onFrame(1)
    onEnd?.()
    return () => {}
  }
  // An animation of nothing: the browser works out the easing, and there is no second copy of the curve to keep.
  const timer = document.documentElement.animate(null, { duration, easing, fill: 'forwards' })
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

/** Whether the drawing that is going onto the page now is a frame of useSettled's. */
let isSteered = false

/**
 * Numbers that settle into a new value over --t-move: `const shown = useSettled({ x, y, radius })`. They go there at
 * once while the reader drags anything, when a key moves a handle that has no stops, at Reset, with reduced motion, and
 * whenever `now` is true. So does a number that wasn't there before, or was NaN because its thing wasn't on the drawing.
 * For one drawing after a change it can still hold numbers of things that have gone, so never take one to mean that a thing is there.
 */
export function useSettled<T extends Record<string, number>>(target: T, now = false): T {
  const [passing, setPassing] = useState<T | null>(null)
  const shown = useRef(target)
  const key = JSON.stringify(target)
  // After the effects of everything drawn with these numbers, which run first.
  useLayoutEffect(() => {
    isSteered = false
  }, [passing])
  useLayoutEffect(() => {
    const to = JSON.parse(key) as T
    const from = shown.current
    const show = (values: T | null) => {
      shown.current = values ?? to
      setPassing(values)
    }
    if (JSON.stringify(from) === key || now || hand.down) return show(null)
    const steer = (values: T | null) => {
      isSteered = true
      show(values)
    }
    steer(between(from, to, 0) as T)
    return glide('--t-move', (progress) => steer(progress < 1 ? (between(from, to, progress) as T) : null))
  }, [key, now])
  // A number that comes while the others are on their way isn't among them yet: it stands in its place at once.
  return passing ? { ...target, ...passing } : target
}

/**
 * For a thing that stands on the stage at `--x` and `--y`: when its place changes it is there at once, and is seen
 * settling into it over --t-move. Not during a drag, nor for a key that moves a free handle. After a Reset always.
 */
export function useSettling(thing: RefObject<Element | null>, { x, y }: Point) {
  const { resets } = useFigure()
  const { box, layout } = useStage()
  const last = useRef({ x, y, resets, time: -Infinity })
  const run = useRef<Animation>(undefined)
  useLayoutEffect(() => {
    const from = last.current
    if (from.x === x && from.y === y) {
      from.resets = resets
      return
    }
    const time = performance.now()
    last.current = { x, y, resets, time }
    // Something else moves it, frame by frame: useSettled, however slow the frames, or a clock or a key that is held down.
    if (isSteered || time - from.time < STEADY) return run.current?.cancel()
    if (hand.down && from.resets === resets) return
    const px = box.current!.clientWidth / layout.width
    // Where it is now, if it had not settled yet. Only then is it worth asking, because the answer costs a layout.
    const isMoving = run.current?.playState === 'running'
    const { e, f } = isMoving ? new DOMMatrix(getComputedStyle(thing.current!).transform) : { e: 0, f: 0 }
    run.current = thing.current!.animate(
      { transform: [`translate(${(from.x - x) * px + e}px, ${(from.y - y) * px + f}px)`, 'none'] },
      timing('--t-move'),
    )
  }, [x, y, resets, thing, box, layout])
}

/** Two changes of place that are nearer to each other than this, in milliseconds, belong to one movement. */
const STEADY = 80

const nothing = () => {}
/** Ends the change of print that is running, if there is one. */
let endPull = nothing

/**
 * Keeps the art of a drawing as it is now, for as long as the new one takes to come up over it. Call it before the change.
 * What it returns lays the old art over the new and runs the front across both. What the two have in common is seen to stay
 * as it is, so only the difference moves. With `back` the front runs home: the old print is lifted off the one below.
 *
 * Null with reduced motion, and while another print is still being changed: whoever presses again is not made to wait.
 */
export function keepPrint(box: HTMLElement) {
  if (endPull !== nothing) {
    endPull()
    return null
  }
  const time = timing('--t-move', '--ease-pass')
  if (!time.duration) return null
  const prints = [...box.querySelectorAll<SVGElement>(':scope > .stage')].map((print) => [print, print.cloneNode(true) as SVGElement] as const)
  return (back: boolean) => {
    const sheet = box.getBoundingClientRect()
    const shift = ({ left, top }: DOMRect) => [left - sheet.left, top - sheet.top] as const
    const runs = prints.flatMap(([print, old]) => {
      const place = shift(print.getBoundingClientRect())
      const clipPath = (ahead: boolean) => [frontPolygon(sheet, back ? 1 : 0, ahead, ...place), frontPolygon(sheet, back ? 0 : 1, ahead, ...place)]
      old.classList.add('stage-old')
      old.setAttribute('aria-hidden', 'true')
      print.after(old)
      return [print.animate({ clipPath: clipPath(back) }, time), old.animate({ clipPath: clipPath(!back) }, time)]
    })
    const listening = new AbortController()
    endPull = () => {
      endPull = nothing
      listening.abort()
      for (const run of runs) run.cancel()
      for (const [, old] of prints) old.remove()
    }
    runs[0]?.addEventListener('finish', () => endPull())
    // The reader is already on to the next thing, and has to see it.
    for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => endPull(), { capture: true, signal: listening.signal })
  }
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
