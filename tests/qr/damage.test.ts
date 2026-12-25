import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { formatBits, gridOf } from '@/lib/qr/grid'
import { createRandom } from '@/lib/random'
import { ADDRESS, mustEncode } from './helpers'

const verdict = (code: qr.QrCode, damaged: qr.Modules) =>
  qr.scanVerdict(code, qr.canLocate(damaged), qr.decode(damaged, { interleave: code.interleave }))

describe('scratchSquares', () => {
  it('hits the squares whose centre is under the line', () => {
    // Along the middle of row 2, from the middle of column 1 to the middle of column 4, on a 10 by 10 code.
    expect(qr.scratchSquares(10, { x: 1.5, y: 2.5 }, { x: 4.5, y: 2.5 }, 1)).toEqual([21, 22, 23, 24])
    // Three wide takes in the rows above and below, and the round ends reach one square further on.
    expect(qr.scratchSquares(10, { x: 1.5, y: 2.5 }, { x: 4.5, y: 2.5 }, 2)).toEqual([
      11, 12, 13, 14, 20, 21, 22, 23, 24, 25, 31, 32, 33, 34,
    ])
    // A diagonal, in either direction.
    const diagonal = qr.scratchSquares(10, { x: 0.5, y: 0.5 }, { x: 3.5, y: 3.5 }, 1)
    expect(diagonal).toEqual([0, 11, 22, 33])
    expect(qr.scratchSquares(10, { x: 3.5, y: 3.5 }, { x: 0.5, y: 0.5 }, 1)).toEqual(diagonal)
  })

  it('hits at least one square with every tap from a width of 1.5, and none outside the code', () => {
    const random = createRandom(1)
    for (let i = 0; i < 2000; i++) {
      const tap = { x: random.float(0, 21), y: random.float(0, 21) }
      const squares = qr.scratchSquares(21, tap, tap, 1.5)
      expect(squares.length).toBeGreaterThan(0)
      expect(squares.every((square) => square >= 0 && square < 441)).toBe(true)
    }
    expect(qr.scratchSquares(21, { x: -5, y: -5 }, { x: -2, y: 30 }, 2)).toEqual([])
    expect(qr.scratchSquares(21, { x: -50, y: -50 }, { x: 70, y: 70 }, 400)).toHaveLength(441)
    expect(qr.scratchSquares(21, { x: NaN, y: 3 }, { x: 4, y: 3 }, 2)).toEqual([])
    expect(qr.scratchSquares(21, { x: 3, y: 3 }, { x: 4, y: 3 }, 0)).toEqual([])
  })
})

describe('logoSquares', () => {
  it('hits exactly side by side squares wherever it is, and is cut off at the edge', () => {
    const centred = qr.logoSquares(29, { x: 14.5, y: 14.5 }, 7)
    expect(centred).toHaveLength(49)
    expect([centred[0], centred.at(-1)]).toEqual([11 * 29 + 11, 17 * 29 + 17])
    const random = createRandom(2)
    for (let i = 0; i < 500; i++) {
      const side = random.int(1, 12)
      const centre = { x: random.float(6, 23), y: random.float(6, 23) }
      expect(qr.logoSquares(29, centre, side)).toHaveLength(side * side)
    }
    // An even side centred on a square puts both edges on the centres of squares. Only one edge counts.
    expect(qr.logoSquares(29, { x: 14.5, y: 14.5 }, 8)).toHaveLength(64)
    expect(qr.logoSquares(29, { x: 0, y: 0 }, 4)).toEqual([0, 1, 29, 30])
    expect(qr.logoSquares(29, { x: 14.5, y: 14.5 }, 0)).toEqual([])
    expect(qr.logoSquares(29, { x: Infinity, y: 0 }, 4)).toEqual([])
  })
})

describe('applyDamage', () => {
  it('turns squares light, never dark, and leaves the original alone', () => {
    const { modules } = mustEncode(ADDRESS)
    const before = modules.slice()
    const damaged = qr.applyDamage(modules, new Set([0, 1, 8, 5000, -1]))
    expect(modules).toEqual(before)
    expect(damaged).toHaveLength(841)
    expect(Array.from(damaged.keys()).filter((square) => damaged[square] !== modules[square])).toEqual([0, 1])
    expect(qr.applyDamage(modules, modules.keys()).every((dark) => dark === 0)).toBe(true)
  })
})

describe('compareDamage', () => {
  it('reports nothing for an undamaged code', () => {
    const code = mustEncode(ADDRESS, { level: 'H' })
    const report = qr.compareDamage(code, code.modules)
    expect(report).toMatchObject({ squaresChanged: 0, bytesChanged: 0, formatBitsChanged: [0, 0] })
    expect(report.blocks).toEqual([33, 33, 34, 34].map((total, block) => ({ block, changed: [], limit: 11, total })))
    expect(report.worst).toBe(report.blocks[0])
  })

  it('counts a byte once however many of its squares changed, and a light square not at all', () => {
    const code = mustEncode(ADDRESS)
    const squares = code.places.flatMap((place, square) => (place?.byte === 9 || place?.byte === 50 ? [square] : []))
    expect(squares).toHaveLength(16)
    const report = qr.compareDamage(code, qr.applyDamage(code.modules, squares))
    expect(report.squaresChanged).toBe(squares.filter((square) => code.modules[square]).length)
    expect(report.blocks).toEqual([{ block: 0, changed: [9, 50], limit: 13, total: 70 }])
  })

  it('counts the format bits of each copy', () => {
    const code = mustEncode(ADDRESS)
    const [first, second] = gridOf(3).format
    const dark = (squares: number[]) => squares.filter((square) => code.modules[square])
    const damaged = qr.applyDamage(code.modules, [...dark(first).slice(0, 4), ...dark(second).slice(0, 1)])
    expect(qr.compareDamage(code, damaged)).toMatchObject({ squaresChanged: 5, bytesChanged: 0, formatBitsChanged: [4, 1] })
  })
})

describe('the figures', () => {
  it('figure 7: a centred logo on 3-M breaks the code between 9 and 11 squares a side', () => {
    // The byte counts are the ones in the notes, found with separate code.
    const code = mustEncode(ADDRESS, { mask: 2 })
    const cover = (target: qr.QrCode, side: number) =>
      qr.applyDamage(target.modules, qr.logoSquares(29, { x: 14.5, y: 14.5 }, side))
    const changed = (target: qr.QrCode, side: number) => qr.compareDamage(target, cover(target, side)).worst.changed.length
    expect([7, 9, 11].map((side) => changed(code, side))).toEqual([8, 11, 18])
    expect([7, 9, 11].map((side) => verdict(code, cover(code, side)))).toEqual(['scans', 'scans', 'beyond-repair'])
    const other = mustEncode(ADDRESS, { mask: 0 })
    expect(changed(other, 9)).toBe(14)
    expect(verdict(other, cover(other, 9))).toBe('beyond-repair')
  })

  it('figure 7: the same logo over a corner marker stops the code being found, with nothing near its limit', () => {
    const code = mustEncode(ADDRESS)
    const damaged = qr.applyDamage(code.modules, qr.logoSquares(29, { x: 3.5, y: 3.5 }, 7))
    expect(verdict(code, damaged)).toBe('not-found')
    expect(qr.decode(damaged)).toMatchObject({ ok: true, text: ADDRESS })
    expect(qr.compareDamage(code, damaged).bytesChanged).toBe(0)
  })

  it('figure 5: one upright scratch, 5 wide and 16 long, that four shuffled blocks share and one block alone cannot take', () => {
    const wound = (interleave: boolean, x: number) => {
      const code = mustEncode(ADDRESS, { level: 'H', mask: 6, interleave })
      const damaged = qr.applyDamage(code.modules, qr.scratchSquares(37, { x, y: 10.5 }, { x, y: 26.5 }, 5))
      return { verdict: verdict(code, damaged), worst: qr.compareDamage(code, damaged).worst.changed.length }
    }
    // Everywhere the scratch fits, the shuffled code survives it. Unshuffled, many places kill a block.
    const places = Array.from({ length: 33 }, (_, i) => i + 2)
    expect(places.map((x) => wound(true, x).verdict)).toEqual(places.map(() => 'scans'))
    const lost = places.filter((x) => wound(false, x).verdict === 'beyond-repair')
    expect(lost.length).toBeGreaterThan(places.length / 3)
    for (const x of lost) expect(wound(false, x).worst).toBeGreaterThan(wound(true, x).worst)
  })

  it('figure 1: the verdict always follows from the numbers on show', () => {
    const random = createRandom(6)
    const seen = new Set<string>()
    for (let round = 0; round < 1200; round++) {
      const code = mustEncode(ADDRESS, { level: qr.LEVELS[round % 4] })
      const squares = new Set<number>()
      for (let stroke = random.int(1, 4); stroke > 0; stroke--) {
        const from = { x: random.float(0, code.size), y: random.float(0, code.size) }
        const to = { x: from.x + random.float(-9, 9), y: from.y + random.float(-9, 9) }
        for (const square of qr.scratchSquares(code.size, from, to, 2)) squares.add(square)
      }
      const damaged = qr.applyDamage(code.modules, squares)
      const report = qr.compareDamage(code, damaged)
      const result = verdict(code, damaged)
      seen.add(result)
      expect(report.squaresChanged).toBeLessThanOrEqual(squares.size)

      const expected = !qr.canLocate(damaged).found
        ? 'not-found'
        : Math.min(...report.formatBitsChanged) > 3
          ? 'format-unreadable'
          : report.worst.changed.length > report.worst.limit
            ? 'beyond-repair'
            : 'scans'
      expect(result).toBe(expected)
    }
    expect([...seen]).toEqual(expect.arrayContaining(['scans', 'not-found', 'beyond-repair']))
  })

  it('figure 1: one pointer move costs far less than the 50 ms a drag may take', () => {
    const code = mustEncode(ADDRESS, { level: 'H' })
    const times = Array.from({ length: 200 }, (_, i) => {
      const start = performance.now()
      const from = { x: 9 + (i % 20), y: 9 }
      const damaged = qr.applyDamage(code.modules, qr.scratchSquares(37, from, { x: from.x, y: 28 }, 4))
      verdict(code, damaged)
      qr.compareDamage(code, damaged)
      return performance.now() - start
    })
    // About 0.1 ms when measured. The bound is loose so that a busy machine cannot fail it.
    expect(times.sort((a, b) => a - b)[100]).toBeLessThan(5)
  })

  it('blames the format strip when what is left of it names another level and mask', () => {
    // 3-M with mask 2 reads 101111001111100. Turn the right squares light and it is 1 bit away from H with mask 5, or
    // 2 bits away from M with mask 5.
    const code = mustEncode(ADDRESS, { mask: 2 })
    const lost = code.places.flatMap((place, square) => (place && place.byte < 30 ? [square] : []))
    const { format } = gridOf(3)
    for (const [level, mask] of [['H', 5], ['M', 5]] as const) {
      for (const [misread, other] of [format, [...format].reverse()] as const) {
        const misreading = misread!.filter((_, bit) => !((formatBits(level, mask) >> bit) & 1))
        const damaged = qr.applyDamage(code.modules, [...other!, ...misreading])
        expect(qr.decode(damaged)).toMatchObject({ ok: false, reason: 'beyond-repair', level, mask })
        // No byte is wrong, so "beyond repair" would contradict the count beside it.
        expect(qr.compareDamage(code, damaged).bytesChanged).toBe(0)
        expect(verdict(code, damaged)).toBe('format-unreadable')

        // With the true format still in the other copy, too many wrong bytes are what stops it, and that is the copy
        // the decoder reports.
        const both = qr.applyDamage(code.modules, [...misreading, ...lost])
        expect(qr.compareDamage(code, both).worst.changed.length).toBeGreaterThan(13)
        expect(qr.decode(both)).toMatchObject({ level: 'M', mask: 2, blocks: [{ ok: false, limit: 13 }] })
        expect(verdict(code, both)).toBe('beyond-repair')
      }
    }
  })

  it('says a code scans when its level is misread as a weaker one and the text still comes out right', () => {
    // Every block that is valid with 13 check bytes is valid with 7, so only the padding differs.
    const code = mustEncode('format', { version: 1, level: 'Q', mask: 3 })
    const weaker = mustEncode('format', { version: 1, level: 'L', mask: 3 })
    const misread = code.modules.slice()
    for (const square of gridOf(1).format.flat()) misread[square] = weaker.modules[square]!
    const read = qr.decode(misread)
    expect(read).toMatchObject({ ok: true, text: 'format', level: 'L' })
    expect(read.messageBytes).toHaveLength(19)
    expect(qr.scanVerdict(code, qr.canLocate(misread), read)).toBe('scans')
  })

  it('calls a code that reads as something else a wrong message', () => {
    const code = mustEncode('pay 10 to Asha')
    const other = mustEncode('pay 90 to Ravi')
    const read = qr.decode(other.modules)
    expect(read.ok).toBe(true)
    expect(qr.scanVerdict(code, qr.canLocate(other.modules), read)).toBe('wrong-message')
  })
})
