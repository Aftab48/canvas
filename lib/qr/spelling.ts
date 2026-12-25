/** The five steps in which figure 3 lays a text on the grid, what the last action changed, and the caption for each state. */
import type { BitPart, BitPartKind, BitStream } from './bits'
import type { QrCode } from './encode'
import type { Modules } from './grid'

/**
 * 1 lays the header and the first character, 2 the other characters, 3 the end mark and the padding, and 4 the check
 * bytes. 5 lays nothing: there the encoder puts its mask on.
 */
export type SpellingStep = 1 | 2 | 3 | 4 | 5

const FIRST_STEP: Record<BitPartKind, SpellingStep> = {
  mode: 1,
  length: 1,
  character: 2,
  terminator: 3,
  padding: 3,
  check: 4,
  remainder: 4,
}

/** The step at which a part goes on the grid. It stays there afterwards. */
export const stepOf = ({ kind, characterIndex }: BitPart): SpellingStep => (characterIndex === 0 ? 1 : FIRST_STEP[kind])

/**
 * The grid at a step, to draw and to decode: the markers and strips of the finished code, and between them the bits laid so
 * far, not masked. A square that has no bit yet is light. At step 5 it is the finished code, which is the first one that
 * `decode` can read.
 *
 * @param stream from `toBits`, and `code` from `encode`, for the same text
 */
export function gridAt(step: SpellingStep, { parts, bits }: Pick<BitStream, 'parts' | 'bits'>, { modules }: Pick<QrCode, 'modules'>): Modules {
  if (step === 5) return modules
  const grid = modules.slice()
  for (const part of parts) {
    const isLaid = stepOf(part) <= step
    part.squares.forEach((square, i) => (grid[square] = isLaid ? bits[part.start + i]! : 0))
  }
  return grid
}

/** A text and how much of it is on the grid. */
export interface Spelling {
  text: string
  step: SpellingStep
}

/**
 * The parts that the last action put on the grid, for the yellow in figure 3. After typing, those are the characters that
 * are different from what stood in the same place before. After a step forward, they are the parts of the new step. A step
 * back adds nothing, and the mask at step 5 changes squares all over the grid, so then there are none.
 *
 * @param before the state before that action, or null at rest
 */
export function freshParts(parts: readonly BitPart[], before: Spelling | null, now: Spelling): BitPart[] {
  if (!before) return []
  if (before.text !== now.text)
    return parts.filter(({ character, characterIndex }) => character !== null && character !== before.text[characterIndex!])
  return now.step === 5 ? [] : parts.filter((part) => stepOf(part) > before.step && stepOf(part) <= now.step)
}

/** Which caption figure 3 shows. A key of `qrCodeFigure3.caption` in strings/en.ts. */
export type SpellingCaption = 'first' | 'empty' | 'letters' | 'one' | 'none' | 'padding' | 'full' | 'check' | 'mask'

/**
 * The caption for each step, with other words for a text of no characters or one, and for a text that leaves no room.
 *
 * @param stream from `toBits`, for the text on show
 */
export function spellingCaption(step: SpellingStep, { characterCount, parts }: Pick<BitStream, 'characterCount' | 'parts'>): SpellingCaption {
  switch (step) {
    case 1:
      return characterCount ? 'first' : 'empty'
    case 2:
      return characterCount === 0 ? 'none' : characterCount === 1 ? 'one' : 'letters'
    case 3:
      return parts.some(({ kind }) => kind === 'padding') ? 'padding' : 'full'
    case 4:
      return 'check'
    case 5:
      return 'mask'
  }
}
