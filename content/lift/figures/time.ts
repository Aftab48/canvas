import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { atOnce } from '@/kit/hand'
import { useClock } from '@/kit/motion'

/**
 * The one time of a figure, in seconds of the simulation. Whatever moves is painted from it straight onto the page, so
 * React has nothing to do from one frame to the next.
 */
export interface Time {
  readonly now: number
  set: (to: number) => void
  /** Calls `paint` each time the clock moves. Returns a way to stop. */
  watch: (paint: () => void) => () => void
}

export function makeTime(from: number): Time {
  const paints = new Set<() => void>()
  let now = from
  return {
    get now() {
      return now
    },
    set(to) {
      now = to
      for (const paint of paints) paint()
    },
    watch(paint) {
      paints.add(paint)
      return () => paints.delete(paint)
    },
  }
}

export const useTime = (from: number) => useState(() => makeTime(from))[0]

/** Paints after each render, and every time the clock moves. */
export function usePaint(time: Time, paint: () => void) {
  const latest = useRef(paint)
  useLayoutEffect(() => {
    latest.current = paint
    paint()
  })
  // Not an ordinary effect: that would go on listening for a moment after its element has left the page.
  useLayoutEffect(() => time.watch(() => latest.current()), [time])
}

/** Something read off the time that seldom changes: the whole second, or whether a moment has come. Only then React draws. */
export function useRead<T extends string | number | boolean>(time: Time, read: (now: number) => T): T {
  const now = () => read(time.now)
  return useSyncExternalStore(time.watch, now, now)
}

/** What a figure's state holds of its clock. */
export interface Standing {
  /** Where the clock last stood, or set out from. */
  at: number
  running: boolean
}

/** The state of a figure with a Play button. */
export interface Playing extends Standing {
  /** How many runs the reader has set going. Give it to the figure as `sayKey`, or a run that ends in the words of the last one is silent. */
  runs: number
}

/**
 * Runs a figure's time `pace` times faster than life. `stand` has to put `at` in the state and end `running`: it is called
 * when the run is over, when the figure leaves the screen, on Pause, and wherever the reader puts the clock.
 *
 * `play(from, end)` belongs in the same handler as the change that sets `running`, and after it. What comes back stays the
 * same from render to render, so that a part it is handed to can be left alone.
 */
export function useRun(figure: RefObject<HTMLElement | null>, time: Time, { at, running }: Standing, pace: number, stand: (at: number) => void) {
  const latest = useRef(stand)
  useLayoutEffect(() => {
    latest.current = stand
  })
  const clock = useClock(
    figure,
    // In whole thousandths, or a run could end a hair before its last second.
    (elapsed) => time.set(Math.round(elapsed * pace) / 1000),
    () => atOnce(() => stand(time.now)),
  )
  useLayoutEffect(() => time.set(at), [time, at, running])
  return useMemo(() => {
    const seek = (to: number) => {
      clock.stop()
      // At once, or the handle would set out for its new place from where React last saw it.
      atOnce(() => latest.current(to))
    }
    return {
      play: (from: number, end: number) => clock.start((end * 1000) / pace, (from * 1000) / pace),
      pause: () => seek(time.now),
      seek,
      stop: clock.stop,
    }
  }, [clock, time, pace])
}
