/** Figure 6, Pick a mask: which words a drawing of the code gets. */
import { decode } from './decode'
import type { Modules } from './grid'
import type { PenaltyMark } from './mask'
import type { Mask } from './tables'

/** Which verdict figure 6 shows. A key of `qrCodeFigure6.verdict` in strings/en.ts. */
export type MaskVerdict = 'same' | 'different'

/** Whether a drawing still reads as the text it was made from. It does under every mask, because the format strip names the mask. */
export function maskVerdict(modules: Modules, text: string): MaskVerdict {
  const read = decode(modules)
  return read.ok && read.text === text ? 'same' : 'different'
}

/** What figure 6 can mark on the code. */
export type MarkedRule = 'none' | PenaltyMark['rule']

/** Which caption figure 6 shows. A key of `qrCodeFigure6.caption` in strings/en.ts. */
export type MaskCaption = 'chosen' | 'other' | PenaltyMark['rule'] | 'noLookalikes'

/**
 * The caption for figure 6.
 * - A rule: the reader has just had its marks drawn. `noLookalikes` when there are none, which only that rule can have.
 * - `chosen` and `other`: whether the mask is the encoder's own. They come back with the next mask, or with `none`.
 *
 * @param mask the one the code is drawn with
 * @param best the encoder's choice, `code.mask`
 * @param rule what is marked
 * @param count how many marks that is
 * @param afterMarking true from a change of rule until the next mask
 */
export function maskCaption(mask: Mask, best: Mask, rule: MarkedRule, count: number, afterMarking: boolean): MaskCaption {
  if (!afterMarking || rule === 'none') return mask === best ? 'chosen' : 'other'
  return rule === 'lookalikes' && count === 0 ? 'noLookalikes' : rule
}
