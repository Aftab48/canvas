import { SAMPLE_LINK, type LinkReason, type LinkResult } from './link'

// Figure 2, Read the shop's code: what its three fields keep, how the link is cut up for its four balloons, and which
// words a state gets. Each choice of words is a key, and the words stand in strings/en.ts under it.

/**
 * Most characters the reader can type in each field. They are far under what a link may hold, because the code has to
 * stay coarse enough to draw. A name of plain letters always fits.
 */
export const CODE_LIMITS = { pa: 40, pn: 24, am: 9 } as const
export type CodeField = keyof typeof CODE_LIMITS

/** How the shop's code is drawn: the level with the most room, and never under 29 squares a side. Options for `qr.encode`. */
export const SHOP_CODE = { level: 'L', minVersion: 3 } as const

/** What a field keeps of a text: as much as it has room for, and no space where none can stand. */
export const keepText = (field: CodeField, text: string) =>
  (field === 'pn' ? text : text.replace(/\s/g, '')).slice(0, CODE_LIMITS[field])

export interface LinkPieces {
  /** `upi://pay?` */
  start: string
  pa: string
  pn: string
  /** The amount and its currency, or null when the payer types it. */
  am: string | null
}

/** The link of the figure in the four pieces that its balloons name. Each ends with the `&` that joins it to the next. */
export function linkPieces(link: string): LinkPieces {
  const [start, pa, pn, ...amount] = link.match(/[^?&]+[?&]?/g) as [string, string, string, ...string[]]
  return { start, pa, pn, am: amount.join('') || null }
}

/** The width of a letter in the site's lettering, in digits. Measured in Barlow Semi Condensed; all the rest is about 1. */
const WIDTHS: [RegExp, number][] = [
  [/[mwMW@%…]/, 1.6],
  [/[A-Z&#]/, 1.25],
  [/[ijlI.,:; ]/, 0.5],
]
const widthOf = (text: string) =>
  [...text].reduce((sum, letter) => sum + (WIDTHS.find(([letters]) => letters.test(letter))?.[1] ?? 1), 0)

/** A text that would be wider than `most` digits loses its middle. Its two ends say the most about it. */
export function cutToFit(text: string, most: number) {
  const letters = [...text]
  let cut = text
  for (let keep = letters.length - 1; keep > 1 && widthOf(cut) > most; keep--)
    cut = `${letters.slice(0, Math.ceil(keep / 2)).join('')}…${letters.slice(-Math.floor(keep / 2)).join('')}`
  return cut
}

/** What can be wrong with the three fields, as a key of the sentence that says so. */
export type CodeProblem =
  | Exclude<LinkReason, 'missing' | 'tooLong' | 'badCode'>
  | 'noAddress'
  | 'noName'
  /** The link is good, and too long for the largest code there is. */
  | 'tooBig'

/**
 * Everything that keeps the fields from making a code, one thing for each field, in the order of the link. The verdict
 * is the first of them.
 *
 * @param fits whether the encoder had room for the link
 */
export function codeProblems(result: LinkResult, fits: boolean): { field: CodeField; problem: CodeProblem }[] {
  // Every address and every amount leave room for a name of plain letters, so it is the name that takes too much.
  if (result.ok) return fits ? [] : [{ field: 'pn', problem: 'tooBig' }]
  return result.problems.map(({ field, reason }) => ({
    field: field as CodeField,
    // Nothing is too long within CODE_LIMITS, and the figure has no category code. The test finds no other reason.
    problem: reason === 'missing' ? (field === 'pa' ? 'noAddress' : 'noName') : (reason as CodeProblem),
  }))
}

/** The caption: the point of the figure until something is typed, and then what the last field that changed means. */
export const codeCaption = (edited: CodeField | null, isGood: boolean, amountFixed: boolean) =>
  edited === null ? 'start' : !isGood ? 'problem' : edited !== 'am' ? edited : amountFixed ? 'amount' : 'noAmount'

/** What stands under the sticker. Anybody can type a real address, and then it is no longer true that nobody has it. */
export const codeWarning = (address: string) => (address === SAMPLE_LINK.pa ? 'invented' : 'typed')
