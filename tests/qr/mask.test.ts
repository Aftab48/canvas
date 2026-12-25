import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { encodeMessageBytes } from '@/lib/qr/encode'
import { ADDRESS, mustEncode, toModules } from './helpers'
import { T6_CODES } from './vectors'

/** ISO table 10, typed out again from the notes. */
const TABLE_10: ((i: number, j: number) => boolean)[] = [
  (i, j) => (i + j) % 2 === 0,
  (i) => i % 2 === 0,
  (_, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
]

describe('applyMask', () => {
  it('flips the squares ISO table 10 names, on data squares only', () => {
    const { roles, size } = mustEncode(ADDRESS)
    for (const mask of qr.MASKS) {
      const pattern = qr.applyMask(new Uint8Array(size * size), mask, roles)
      pattern.forEach((dark, square) => {
        const data = ['message', 'check', 'remainder'].includes(roles[square]!)
        expect(dark === 1).toBe(data && TABLE_10[mask]!(Math.floor(square / size), square % size))
      })
    }
  })

  it('undoes itself and leaves its input alone', () => {
    const code = mustEncode(ADDRESS)
    const before = code.modules.slice()
    for (const mask of qr.MASKS) {
      expect(qr.applyMask(qr.applyMask(code.modules, mask, code.roles), mask, code.roles)).toEqual(before)
    }
    expect(code.modules).toEqual(before)
  })
})

describe('penalty', () => {
  // The unit values are from ZXing's MaskUtilTestCase, set in square drawings that trip no other rule.
  const lines = (size: number, ...rows: string[]) =>
    qr.penalty(toModules([...rows, ...Array<string>(size - rows.length).fill('0'.repeat(size))]))

  it('rule 1: a run of 4 is free, 5 costs 3, 6 costs 4', () => {
    // The rows below are stripes two wide, so that only the first row can start a run at square 0.
    const stripes = Array.from({ length: 7 }, (_, row) => (row % 4 < 2 ? '01100110' : '10011001'))
    const run = (first: string) =>
      qr.penaltyMarks(toModules([first, ...stripes])).filter((mark) => mark.rule === 'runs' && mark.squares[0] === 0)
    expect(run('11110110')).toEqual([])
    expect(run('11111011')).toEqual([{ rule: 'runs', points: 3, squares: [0, 1, 2, 3, 4] }])
    expect(run('11111101')).toEqual([{ rule: 'runs', points: 4, squares: [0, 1, 2, 3, 4, 5] }])
  })

  it('rule 1 counts rows and columns of either colour', () => {
    expect(lines(5).runs).toBe(5 * 3 + 5 * 3)
    expect(lines(6).runs).toBe(6 * 4 + 6 * 4)
  })

  it('rule 2: a uniform 2 by 2 costs 3, a uniform 3 by 3 costs 12', () => {
    expect(lines(2).patches).toBe(3)
    expect(lines(3).patches).toBe(12)
    expect(qr.penalty(toModules(['111', '111', '111'])).patches).toBe(12)
    expect(qr.penalty(toModules(['10', '01'])).patches).toBe(0)
  })

  it('rule 3: a look-alike needs four light squares on one side, inside the code, and costs 40 once', () => {
    expect(lines(11, '00001011101').lookalikes).toBe(40)
    expect(lines(11, '10111010000').lookalikes).toBe(40)
    expect(lines(15, '000010111010000').lookalikes).toBe(40)
    expect(lines(7, '1011101').lookalikes).toBe(0)
    expect(lines(11, '00010111010').lookalikes).toBe(0)
    // The same down a column.
    expect(lines(11, ...[...'00001011101'].map((bit) => bit + '0'.repeat(10))).lookalikes).toBe(40)
    // The light squares that made it count are marked with it: after, before, or on both sides.
    for (const row of ['10111010000', '00001011101', '000010111010000']) {
      const marks = qr.penaltyMarks(toModules([row, ...Array<string>(row.length - 1).fill('0'.repeat(row.length))]))
      expect(marks.find((mark) => mark.rule === 'lookalikes')!.squares).toEqual(Array.from(row, (_, i) => i))
    }
  })

  it('rule 4: all light costs 100, half dark nothing, two thirds dark 30', () => {
    expect(lines(6).balance).toBe(100)
    expect(qr.penalty(toModules(['10', '01'])).balance).toBe(0)
    expect(qr.penalty(toModules(['110', '110', '110'])).balance).toBe(30)
  })

  // Worked out twice by the notes with separate code, not by this library.
  it.each([
    ['L', 3, [799, 800, 572, 677, 806, 652, 667, 583], 2],
    ['M', 3, [703, 624, 533, 632, 655, 557, 690, 755], 2],
    ['Q', 4, [1024, 1004, 725, 855, 736, 769, 867, 806], 2],
    ['H', 5, [1213, 956, 1082, 1169, 1156, 1010, 776, 1132], 6],
  ] as const)('scores the eight masks of the address at level %s', (level, version, totals, chosen) => {
    const code = mustEncode(ADDRESS, { level })
    expect(code).toMatchObject({ version, mask: chosen })
    const candidates = qr.compareMasks(code)
    expect(candidates.map((candidate) => candidate.penalty.total)).toEqual(totals)
    for (const { mask, modules, penalty } of candidates) {
      expect(modules).toEqual(mustEncode(ADDRESS, { level, mask }).modules)
      expect(penalty.total).toBe(penalty.runs + penalty.patches + penalty.lookalikes + penalty.balance)
      const byRule = { runs: 0, patches: 0, lookalikes: 0 }
      for (const mark of qr.penaltyMarks(modules)) byRule[mark.rule] += mark.points
      expect(penalty).toMatchObject(byRule)
    }
    // The comparison is the same whichever mask the code was drawn with.
    expect(qr.compareMasks(mustEncode(ADDRESS, { level, mask: 7 }))).toEqual(candidates)
  })

  it('gives the ZXing codes the scores in the notes', () => {
    const scores = T6_CODES.map(({ matrix }) => qr.penalty(toModules(matrix)).total)
    expect(scores).toEqual([310, 372, 324, 314, 383, 430])
  })

  it('keeps the lowest mask number on a tie', () => {
    let ties = 0
    for (let i = 0; i < 400; i++) {
      const code = encodeMessageBytes(Array.from({ length: 19 }, (_, at) => (i * 31 + at * 7) & 255), 1, 'L')
      const totals = qr.compareMasks(code).map((candidate) => candidate.penalty.total)
      const lowest = Math.min(...totals)
      if (totals.indexOf(lowest) !== totals.lastIndexOf(lowest)) ties++
      expect(code.mask).toBe(totals.indexOf(lowest))
    }
    expect(ties).toBeGreaterThan(0)
  })
})
