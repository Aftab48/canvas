/** The race to show a call once the app's service has started. */
import type { FaultId } from './run'
import { cite } from './sources'

/** Android's documented limit from the service starting to its notification showing, in ms. */
export const WINDOW_MS = 5_000

/**
 * Where the window comes from. Call it the documented limit. Android 17's published code waits longer, so a verdict
 * may say "missed the five seconds Android allows", never that the app is closed at exactly five.
 */
export const WINDOW_SOURCE = cite('services', 'the service must call its startForeground() method within five seconds')

/** How long the app has to handle the push itself, in ms. A separate limit from the window: `SOURCES.pushHandler`. */
export const PUSH_HANDLER_MS = 20_000

/**
 * The steps the reader stretches in figure 5: the push arrives and the app's process starts; the call notification is
 * shown; the ringtone starts; the voice connects.
 */
export type StartupStep = 'wake' | 'show' | 'ringtone' | 'voice'

/**
 * - `show-first`: Pager's order. Once the call shows, the system plays the ringtone and the voice connects while it
 *   rings, so only showing the call races the window.
 * - `connect-first`: the mistake. The app gets the ringtone and the voice ready before it shows anything, so they
 *   eat the window too.
 */
export type StartupOrder = 'show-first' | 'connect-first'

/** Made-up lengths for the default drawing, in ms. In time when the call shows first, too late when the voice does. */
export const EXAMPLE_STEPS: Readonly<Record<StartupStep, number>> = { wake: 700, show: 400, ringtone: 900, voice: 4_200 }

/** One bar in the drawing. Times are ms from the push arriving. */
export interface BudgetStep {
  id: StartupStep
  startMs: number
  endMs: number
  /** Whether its length counts against the window. */
  counts: boolean
  /** Whether it is the counted step during which the window closed. */
  breaks: boolean
}

export interface Budget {
  ok: true
  verdict: 'in-time' | 'too-late'
  /** The steps in the order they start. After `show` in 'show-first', ringtone and voice run side by side. */
  steps: BudgetStep[]
  /** The window, from the service starting to its documented end, in ms from the push arriving. */
  window: { startMs: number; endMs: number }
  /** From the service starting to the call showing, in ms. In time when this is `WINDOW_MS` or less. */
  usedMs: number
  /** What is left of the window, in ms. Negative when too late. */
  spareMs: number
  /** The step that broke it, or null when in time. */
  brokenBy: StartupStep | null
  /** The same result for `run`: pass it as an attempt's `fault` to see what a missed window costs the call. */
  fault: Extract<FaultId, 'window-missed'> | null
}

/** Why there is no answer: that step's length is negative or not a number. */
export type BudgetResult = Budget | { ok: false; problem: 'bad-step'; step: StartupStep }

/**
 * Whether the call is shown inside the documented window, and which step used it up. Figure 5. Step lengths are in ms
 * and may be zero. Waking is never counted, because the clock starts when the service does.
 */
export function budget(lengths: Readonly<Record<StartupStep, number>>, order: StartupOrder): BudgetResult {
  const bad = (['wake', 'show', 'ringtone', 'voice'] as const).find((id) => !(lengths[id] >= 0 && lengths[id] < Infinity))
  if (bad) return { ok: false, problem: 'bad-step', step: bad }

  const counted: StartupStep[] = order === 'show-first' ? ['show'] : ['ringtone', 'voice', 'show']
  const steps: BudgetStep[] = [{ id: 'wake', startMs: 0, endMs: lengths.wake, counts: false, breaks: false }]
  // Added up from zero, not from the wake step, so that exactly 5,000 ms stays exactly 5,000 ms.
  let usedMs = 0
  let brokenBy: StartupStep | null = null
  for (const id of counted) {
    const startMs = lengths.wake + usedMs
    usedMs += lengths[id]
    const breaks = !brokenBy && usedMs > WINDOW_MS
    if (breaks) brokenBy = id
    steps.push({ id, startMs, endMs: lengths.wake + usedMs, counts: true, breaks })
  }
  if (order === 'show-first') {
    const startMs = lengths.wake + usedMs
    for (const id of ['ringtone', 'voice'] as const)
      steps.push({ id, startMs, endMs: startMs + lengths[id], counts: false, breaks: false })
  }

  return {
    ok: true,
    verdict: brokenBy ? 'too-late' : 'in-time',
    steps,
    window: { startMs: lengths.wake, endMs: lengths.wake + WINDOW_MS },
    usedMs,
    spareMs: WINDOW_MS - usedMs,
    brokenBy,
    fault: brokenBy && 'window-missed',
  }
}
