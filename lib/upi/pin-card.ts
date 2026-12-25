import { HOPS, MAIN_HOPS, type Actor } from './hops'
import { visibility, type Access, type SightNote } from './visibility'

// What figure 4 says about the PIN at each party. As in telling.ts these are keys, and the words stand in strings/en.ts.

/** The PIN that is typed already when the figure opens. Invented, like everything in SAMPLE_PAYMENT. */
export const SAMPLE_PIN = '4926'

/** The hops that carry the PIN, in order: into your phone, on to the switch and from there to your bank. */
export const pinHops = () => MAIN_HOPS.filter((id) => HOPS[id].carries.includes('pin'))

/** The key of the sentence on the lens's card, and of the verdict under the drawing. */
export function pinCard(actor: Actor) {
  const { note, access } = visibility(actor).pin
  // The test looks at all six parties and finds no other key.
  return (note ?? access) as Extract<SightNote, 'typedIt' | 'opensAndRelocks' | 'opensAndChecks'> | Extract<Access, 'sealed' | 'no'>
}

/** Whose key is on the PIN when it leaves a party, or null for a party that doesn't pass it on. The card names that party. */
export const pinLockedAfter = (actor: Actor) =>
  MAIN_HOPS.map((id) => HOPS[id]).find(({ from, pinLockedFor }) => from === actor && pinLockedFor)?.pinLockedFor ?? null

/** The key of the caption: the party under the lens, once the reader has done something. */
export const pinCaption = (actor: Actor, touched: boolean) => (touched ? actor : 'start')
