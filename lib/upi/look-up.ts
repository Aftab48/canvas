import { HOPS, type Actor, type HopFacts, type Payment } from './hops'
import { reveal, visibility } from './visibility'

// What figure 3 shows of the party under its lens. As in telling.ts, the words for a key stand in strings/en.ts.

/** The rows of the card, from the nickname to the account it stands for. */
const ROWS = ['shopAddress', 'shopName', 'shopAccount'] as const

/** What one party can read about the shop by the end of a payment that works. */
export interface LookUp {
  /**
   * `access` is the key of what the row says: the text itself, that no public document says, or `no`, which happens to
   * you alone, about the account number, whose last four digits an app may show. The test finds no other key.
   */
  rows: { field: (typeof ROWS)[number]; access: 'reads' | 'unconfirmed' | 'no'; text: string }[]
  /** The hop that brought the lowest of the rows that somebody told this party. Null if it knew them, or if nothing says. */
  toldBy: HopFacts | null
}

export function lookUp(payment: Payment, actor: Actor): LookUp {
  const sights = visibility(actor)
  const told = ROWS.findLast((field) => sights[field].access === 'reads' && sights[field].since)
  return {
    rows: ROWS.map((field) => ({
      field,
      access: sights[field].access as LookUp['rows'][number]['access'],
      text: reveal(payment, field, sights[field]) ?? '',
    })),
    toldBy: told ? HOPS[sights[told].since!] : null,
  }
}

/** Figure 3's caption: the party under the lens, or the point of the whole figure until the lens has been moved. */
export const lookUpCaption = (actor: Actor, isMoved: boolean): Actor | 'start' => (isMoved ? actor : 'start')
