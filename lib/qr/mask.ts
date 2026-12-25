/**
 * The eight masks and the four penalty rules that choose between them.
 * Source: ISO/IEC 18004:2006, clause 6.8, Tables 10 and 11. The standard leaves some counting open, so this follows
 * ZXing's reading: the symbol alone is scored, without its margin, and a look-alike marker costs 40 once.
 * Other encoders count differently and may choose another mask. Their codes are just as valid.
 */
import type { Modules } from './grid'
import type { Mask, Role } from './tables'

/** Whether a mask flips the square at this row and column. */
export function flips(mask: Mask, row: number, col: number): boolean {
  const product = row * col
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0
    case 1:
      return row % 2 === 0
    case 2:
      return col % 3 === 0
    case 3:
      return (row + col) % 3 === 0
    case 4:
      return ((row >> 1) + Math.floor(col / 3)) % 2 === 0
    case 5:
      return (product % 2) + (product % 3) === 0
    case 6:
      return ((product % 2) + (product % 3)) % 2 === 0
    case 7:
      return (((row + col) % 2) + (product % 3)) % 2 === 0
  }
}

/**
 * Flips the data squares a mask names and leaves every marker and format strip alone. Applying the same mask twice
 * gives the first drawing back, so this also takes a mask off. Figures 3 and 6 use it:
 * - `applyMask(code.modules, code.mask, code.roles)` shows the bits before masking, 1 for dark;
 * - `applyMask(new Uint8Array(code.modules.length), mask, code.roles)` shows the pattern of a mask by itself.
 *
 * It does not rewrite the format strip, which names the mask. `compareMasks` gives complete codes.
 *
 * @param roles the `roles` of the same code
 */
export function applyMask(modules: Modules, mask: Mask, roles: readonly Role[]): Modules {
  const size = Math.sqrt(modules.length)
  return modules.map((dark, square) => {
    const role = roles[square]
    const data = role === 'message' || role === 'check' || role === 'remainder'
    return data && flips(mask, Math.floor(square / size), square % size) ? dark ^ 1 : dark
  })
}

/** Points against a drawing, by rule. Lower is better. */
export interface Penalty {
  /** Rule 1: 3 points for five squares of one colour in a row or column, and 1 more for each further square. */
  runs: number
  /** Rule 2: 3 points for every 2 by 2 patch of one colour, overlapping ones included. */
  patches: number
  /** Rule 3: 40 points for each stretch that looks like the middle of a corner marker with light beside it. */
  lookalikes: number
  /** Rule 4: 10 points for each full 5 per cent that the dark share is away from half. */
  balance: number
  /** All four together. The encoder keeps the mask with the lowest. */
  total: number
}

/** One thing rules 1 to 3 found, so that figure 6 can mark it on the drawing. */
export interface PenaltyMark {
  rule: 'runs' | 'patches' | 'lookalikes'
  points: number
  /** The squares involved: a run, a 2 by 2 patch, or a look-alike with the light squares that made it count. */
  squares: number[]
}

const LOOKALIKE = [1, 0, 1, 1, 1, 0, 1]

/** Everything rules 1 to 3 object to in a drawing. The points of each rule add up to its score in `penalty`. */
export function penaltyMarks(modules: Modules): PenaltyMark[] {
  const size = Math.sqrt(modules.length)
  const marks: PenaltyMark[] = []

  for (let line = 0; line < size * 2; line++) {
    const [first, step] = line < size ? [line * size, 1] : [line - size, size]
    const dark = (i: number) => modules[first + i * step]
    const squares = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => first + (from + i) * step)
    const light = (from: number) => from >= 0 && from + 4 <= size && [0, 1, 2, 3].every((i) => dark(from + i) === 0)

    for (let from = 0, to = 1; from < size; from = to++) {
      while (to < size && dark(to) === dark(from)) to++
      if (to - from >= 5) marks.push({ rule: 'runs', points: to - from - 2, squares: squares(from, to) })
    }
    for (let from = 0; from + 7 <= size; from++) {
      if (!LOOKALIKE.every((want, i) => dark(from + i) === want)) continue
      const before = light(from - 4)
      const after = light(from + 7)
      if (before || after) {
        marks.push({ rule: 'lookalikes', points: 40, squares: squares(from - (before ? 4 : 0), from + 7 + (after ? 4 : 0)) })
      }
    }
  }
  for (let square = 0; square < size * (size - 1); square++) {
    if (square % size === size - 1) continue
    const patch = [square, square + 1, square + size, square + size + 1]
    if (patch.every((other) => modules[other] === modules[square])) marks.push({ rule: 'patches', points: 3, squares: patch })
  }
  return marks
}

/** Scores a complete drawing, format strips and markers included, for figure 6's readouts. */
export function penalty(modules: Modules): Penalty {
  const score = { runs: 0, patches: 0, lookalikes: 0 }
  for (const mark of penaltyMarks(modules)) score[mark.rule] += mark.points
  const dark = modules.reduce((sum, module) => sum + module, 0)
  const balance = 10 * Math.floor((Math.abs(2 * dark - modules.length) * 10) / modules.length)
  return { ...score, balance, total: score.runs + score.patches + score.lookalikes + balance }
}
