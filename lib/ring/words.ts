/**
 * Which words a figure shows for a state. A function here returns a key, and strings/en.ts has the words under it, so
 * that tests/ring/essay.test.ts can check what every state of a figure says.
 */
import type { Basis, Presentation } from './present'

/** The three ways a call lands on a phone, the loudest first: the whole screen, a strip at the top, a line in the list. */
export const LANDINGS = ['full-screen', 'banner', 'silent'] as const
export type Landing = (typeof LANDINGS)[number]

export interface Landed {
  landing: Landing
  rings: boolean
  basis: Exclude<Basis, 'unknown'>
  /** Figure 1. No page promises the ring under Battery Saver, so there the verdict says "should". */
  verdict: Landing | 'inferred'
}

/** What `present` returned for a call, as figures 1 and 6 draw it. Null when the call never shows, or no page says. */
export function landed({ result, sound, basis }: Pick<Presentation, 'result' | 'sound' | 'basis'>): Landed | null {
  const landing = LANDINGS.find((way) => way === result)
  if (!landing || basis === 'unknown') return null
  return {
    landing,
    rings: sound === 'ringtone',
    basis,
    verdict: landing === 'full-screen' && basis === 'inferred' ? 'inferred' : landing,
  }
}
