/** Figure 5: how far a step can be stretched, and which words a race gets. strings/en.ts has the words under these keys. */
import type { Budget, StartupOrder, StartupStep } from './budget'

/** The longest the reader can make one step, and the length of the scale that all four have to fit on, in ms. */
export const LONGEST_STEP_MS = 6_000
export const RACE_SCALE_MS = 12_000

type Lengths = Readonly<Record<StartupStep, number>>

/** How far this step can go beside the other three. All four together stay on the scale in either order. */
export const roomFor = (lengths: Lengths, id: StartupStep) =>
  Math.min(LONGEST_STEP_MS, RACE_SCALE_MS - (lengths.wake + lengths.show + lengths.ringtone + lengths.voice - lengths[id]))

/** The lengths with one step changed, in whole tenths of a second, so that exactly 5,000 ms stays exact. */
export function stretch(lengths: Lengths, id: StartupStep, ms: number): Record<StartupStep, number> {
  const tenths = Math.round(ms / 100) * 100
  return { ...lengths, [id]: Math.max(0, Math.min(tenths, roomFor(lengths, id))) }
}

/** What there is to say about the time: some of it is left, exactly none is, or it ran out. */
export const raceVerdict = ({ spareMs }: Pick<Budget, 'spareMs'>) => (spareMs > 0 ? 'spare' : spareMs === 0 ? 'exact' : 'late')

/** What the reader touched last. Null at rest. */
export type Touched = StartupStep | 'order' | null

/** The caption: about the step the reader has just stretched if there is more to say of it, or else about the order. */
export function raceCaption({ brokenBy }: Pick<Budget, 'brokenBy'>, order: StartupOrder, last: Touched) {
  if (last === 'wake') return 'wake'
  // Waking never counts, so it is never what broke the window.
  if (order === 'connect-first') return brokenBy ? (`last-${brokenBy as Exclude<StartupStep, 'wake'>}` as const) : 'last-fits'
  if (brokenBy) return 'first-late'
  if (last === 'show') return 'show'
  return last === 'ringtone' || last === 'voice' ? 'free' : 'first'
}
