/**
 * The numbers essay 1 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 */
import { decodeQR } from 'qr/decode.js'
import { describe, expect, it } from 'vitest'
import * as qr from '@/lib/qr'
import { ADDRESS, mustEncode, toPicture } from './helpers'

const codes = Object.fromEntries(qr.LEVELS.map((level) => [level, mustEncode(ADDRESS, { level })])) as Record<
  qr.Level,
  qr.QrCode
>

/** What the readouts of figures 1, 5 and 7 show for a set of damaged squares. */
function outcome(code: qr.QrCode, squares: ReadonlySet<number> | readonly number[]) {
  const damaged = qr.applyDamage(code.modules, squares)
  const located = qr.canLocate(damaged)
  const decoded = qr.decode(damaged, { interleave: code.interleave })
  const report = qr.compareDamage(code, damaged)
  return {
    damaged,
    located,
    /** Squares painted or covered, whatever colour they were. */
    squares: new Set(squares).size,
    verdict: qr.scanVerdict(code, located, decoded),
    /** How reading alone went, as if the code had been found. */
    reading: qr.scanVerdict(code, { ...located, found: true }, decoded),
    lost: report.blocks.map((block) => block.changed.length),
    worst: report.worst.changed.length,
    limit: report.worst.limit,
    bytes: report.bytesChanged,
    format: report.formatBitsChanged,
    report,
  }
}

/** Whether the second, independent decoder reads the address off a picture of the code. */
function secondReaderReads(modules: qr.Modules, pixelsPerSquare?: number): boolean {
  try {
    return decodeQR(toPicture(modules, pixelsPerSquare), { timeLimit: Infinity }) === ADDRESS
  } catch {
    return false
  }
}

const rowAndCol = (size: number) => (square: number) => [Math.floor(square / size), square % size]
const countBy = <T extends string>(items: readonly T[]) => {
  const counts: Partial<Record<T, number>> = {}
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1
  return counts
}

describe('the codes of this page', () => {
  it('have these sizes, bytes, blocks, repairs and masks', () => {
    const rows = qr.LEVELS.map((level) => {
      const { version, size, blocks, mask } = codes[level]
      const { totalBytes, limit } = qr.versionInfo(version, level)
      return [level, version, size, size * size, totalBytes, blocks.length, limit, mask]
    })
    expect(rows).toEqual([
      ['L', 3, 29, 841, 70, 1, 7, 2],
      ['M', 3, 29, 841, 70, 1, 13, 2],
      ['Q', 4, 33, 1089, 100, 2, 13, 2],
      ['H', 5, 37, 1369, 134, 4, 11, 6],
    ])
  })

  it('compare the way the prose says', () => {
    // 63% more squares at H than at M, and 44 repairs in all out of 134 bytes, about one in three.
    expect(Math.round((1369 / 841 - 1) * 100)).toBe(63)
    expect(codes.H.blocks.reduce((sum, block) => sum + block.limit, 0)).toBe(44)
    // On a sticker 3 cm across, margin included, a square is 0.8 mm at M and two thirds of a millimetre at H.
    expect([codes.M, codes.H].map(({ size }) => (30 / (size + 8)).toFixed(2))).toEqual(['0.81', '0.67'])
  })
})

describe('figure 1, Scratch the code, and the opening of the contents page', () => {
  /** Fractions of the sticker, light margin included. */
  const ZIGZAG = [
    { x: 0.35, y: 0.6 },
    { x: 0.73, y: 0.31 },
    { x: 0.34, y: 0.73 },
    { x: 0.71, y: 0.48 },
  ] as const
  const COIN = ZIGZAG[3]

  const inSquares = (size: number, { x, y }: qr.Point) => ({ x: x * (size + 8) - 4, y: y * (size + 8) - 4 })
  const stroke = (size: number, from: qr.Point, to: qr.Point) =>
    qr.scratchSquares(size, inSquares(size, from), inSquares(size, to), (size + 8) / 18)
  const scratch = (size: number, points: readonly qr.Point[]) =>
    points.slice(1).flatMap((to, i) => stroke(size, points[i]!, to))
  const show = (level: qr.Level, squares: readonly number[]) => {
    const { squares: painted, worst, limit, verdict } = outcome(codes[level], squares)
    return [painted, worst, limit, verdict]
  }

  it('starts at level H with 145 squares painted, 28 of 134 bytes broken, 7 in every block, and scans', () => {
    const start = outcome(codes.H, scratch(37, ZIGZAG))
    expect(start).toMatchObject({ squares: 145, bytes: 28, lost: [7, 7, 7, 7], limit: 11, verdict: 'scans' })
    expect(secondReaderReads(start.damaged)).toBe(true)
    // The scratches cross data squares and nothing else.
    expect(new Set(scratch(37, ZIGZAG).map((square) => codes.H.roles[square]))).toEqual(new Set(['message', 'check']))
  })

  it('has the same scratches scan at H and Q and kill the code at M and L', () => {
    expect(qr.LEVELS.map((level) => show(level, scratch(codes[level].size, ZIGZAG)))).toEqual([
      [102, 20, 7, 'beyond-repair'],
      [102, 20, 13, 'beyond-repair'],
      [121, 12, 13, 'scans'],
      [145, 7, 11, 'scans'],
    ])
    expect(outcome(codes.Q, scratch(33, ZIGZAG))).toMatchObject({ lost: [12, 12], bytes: 24 })
  })

  it('paints the same default squares in every browser: no square is on the edge of the brush', () => {
    for (const { size } of Object.values(codes)) {
      const squares = new Set(scratch(size, ZIGZAG))
      for (const nudge of [-0.0008, 0.0008]) {
        const other = ZIGZAG.slice(1).flatMap((to, i) =>
          qr.scratchSquares(size, inSquares(size, ZIGZAG[i]!), inSquares(size, to), (size + 8) / 18 + nudge),
        )
        expect(new Set(other)).toEqual(squares)
      }
    }
  })

  it('rests the coin on column 28, row 18', () => {
    const { x, y } = inSquares(37, COIN)
    expect([Math.floor(x) + 1, Math.floor(y) + 1]).toEqual([28, 18])
  })

  const FIRST = { x: 0.4, y: 0.85 }
  const SECOND = { x: 0.8, y: 0.65 }

  it('goes on scanning after one long drag, and dies on the next', () => {
    expect(show('H', scratch(37, [...ZIGZAG, FIRST]))).toEqual([188, 9, 11, 'scans'])
    expect(show('H', scratch(37, [...ZIGZAG, FIRST, SECOND]))).toEqual([229, 12, 11, 'beyond-repair'])
  })

  it('paints the same squares however many events a straight drag arrives in', () => {
    const [from, to] = [COIN, FIRST]
    for (const events of [2, 7, 25, 120]) {
      const points = Array.from({ length: events + 1 }, (_, i) => ({
        x: from.x + ((to.x - from.x) * i) / events,
        y: from.y + ((to.y - from.y) * i) / events,
      }))
      expect(new Set(scratch(37, points))).toEqual(new Set(stroke(37, from, to)))
    }
  })

  it('gives those drags the same verdicts when the pointer lands up to half a pixel off, but not the same squares', () => {
    // On a phone the sticker is 315 px wide. The end-to-end test may rely on the verdicts and on these ranges.
    const off = [-0.5, 0, 0.5].flatMap((x) => [-0.5, 0, 0.5].map((y) => ({ x: x / 315, y: y / 315 })))
    const near = (point: qr.Point, by: qr.Point) => ({ x: point.x + by.x, y: point.y + by.y })
    const after = off.map((by) => show('H', scratch(37, [...ZIGZAG, near(FIRST, by)])))
    const range = (shown: ReturnType<typeof show>[], column: 0 | 1) => {
      const values = shown.map((row) => Number(row[column]))
      return [Math.min(...values), Math.max(...values)]
    }
    expect(new Set(after.map((row) => row[3]))).toEqual(new Set(['scans']))
    expect([range(after, 0), range(after, 1)]).toEqual([[188, 191], [9, 9]])
    const dead = off.flatMap((by) => off.map((by2) => show('H', scratch(37, [...ZIGZAG, near(FIRST, by), near(SECOND, by2)]))))
    expect(new Set(dead.map((row) => row[3]))).toEqual(new Set(['beyond-repair']))
    expect([range(dead, 0), range(dead, 1)]).toEqual([[229, 240], [12, 13]])
  })

  it('dies on the third key press: Shift and Down, then Shift and Left twice', () => {
    const squares = scratch(37, ZIGZAG)
    let at = inSquares(37, COIN)
    const shown = [[0, 10], [-10, 0], [-10, 0]].map(([dx, dy]) => {
      const to = { x: at.x + dx!, y: at.y + dy! }
      squares.push(...qr.scratchSquares(37, at, to, 45 / 18))
      at = to
      return show('H', squares)
    })
    expect(shown).toEqual([
      [165, 8, 11, 'scans'],
      [195, 11, 11, 'scans'],
      [211, 12, 11, 'beyond-repair'],
    ])
  })

  describe('has the caption', () => {
    const captionOf = (level: qr.Level, squares: readonly number[], afterLevelChange = false) => {
      const { verdict, report } = outcome(codes[level], squares)
      return [qr.scratchCaption(verdict, report, afterLevelChange), verdict]
    }
    /** The zigzag, and then more scratches, each a list of points. */
    const and = (size: number, ...more: (readonly qr.Point[])[]) => [ZIGZAG, ...more].flatMap((points) => scratch(size, points))
    /** The three key presses of the test above, as fractions of the sticker. */
    const DOWN = { x: COIN.x, y: COIN.y + 10 / 45 }
    const LEFT = { x: DOWN.x - 10 / 45, y: DOWN.y }
    const FURTHER = { x: DOWN.x - 20 / 45, y: DOWN.y }

    it('scans, lastRepair and beyond as the repairs run out at level H', () => {
      expect(captionOf('H', and(37))).toEqual(['scans', 'scans'])
      expect(captionOf('H', and(37, [COIN, DOWN]))).toEqual(['scans', 'scans'])
      expect(show('H', and(37, [COIN, DOWN, LEFT]))).toEqual([195, 11, 11, 'scans'])
      expect(captionOf('H', and(37, [COIN, DOWN, LEFT]))).toEqual(['lastRepair', 'scans'])
      expect(captionOf('H', and(37, [COIN, DOWN, FURTHER]))).toEqual(['beyond', 'beyond-repair'])
    })

    it('notFound for a scratch across any of the three corners, at every level', () => {
      for (const level of qr.LEVELS) {
        for (const corner of [
          [{ x: 0.05, y: 0.17 }, { x: 0.3, y: 0.17 }],
          [{ x: 0.7, y: 0.17 }, { x: 0.95, y: 0.17 }],
          [{ x: 0.05, y: 0.83 }, { x: 0.3, y: 0.83 }],
        ])
          expect(captionOf(level, scratch(codes[level].size, corner))).toEqual(['notFound', 'not-found'])
      }
    })

    it('format for scratches through both copies of the format strip', () => {
      const strip = 12.5 / 45
      const squares = and(37, [{ x: 0.07, y: strip }, { x: 0.93, y: strip }], [{ x: strip, y: 0.07 }, { x: strip, y: 0.93 }])
      expect(captionOf('H', squares)).toEqual(['format', 'format-unreadable'])
    })

    it('wrong for damage at level L that the check bytes repair into another text', () => {
      // Solved for, byte by byte: 400,000 random scratches on top of the zigzag at level L never led to this.
      const squares = [132, 219, 266, 268, 280, 307, 326, 346, 352, 365, 378, 386, 407, 437, 445, 468, 497, 498, 501, 648]
      const { damaged, worst, limit } = outcome(codes.L, squares)
      expect([worst, limit]).toEqual([14, 7])
      expect(qr.decode(damaged)).toMatchObject({ ok: true, text: "hvups://cac&as'4ftabAlam,Tech#6Lmck$e" })
      expect(captionOf('L', squares)).toEqual(['wrong', 'wrong-message'])
    })

    it('level after a change of level, whether the code survives it or not, until the next scratch', () => {
      expect(captionOf('Q', and(33), true)).toEqual(['level', 'scans'])
      expect(captionOf('M', and(29), true)).toEqual(['level', 'beyond-repair'])
      expect(captionOf('Q', and(33))).toEqual(['scans', 'scans'])
      expect(captionOf('M', and(29))).toEqual(['beyond', 'beyond-repair'])
    })
  })

  it('shows 11%, then 14%, then 17% damage on the contents page', () => {
    expect([145, 188, 229].map((painted) => Math.round((painted / 1369) * 100))).toEqual([11, 14, 17])
  })
})

describe('figure 2, Find the parts', () => {
  const { roles, size, modules } = codes.M
  const layers = roles.map((role) => qr.LAYER_OF[role])
  const squares = qr.squaresOfLayers(roles)
  const counts = { corners: 192, timing: 26, alignment: 25, format: 31, message: 352, check: 208, spare: 7 }

  it('has these squares in each part', () => {
    expect(countBy(layers)).toEqual(counts)
    expect(Object.fromEntries(Object.entries(squares).map(([layer, { size: count }]) => [layer, count]))).toEqual(counts)
    const share = (count: number) => ((count / 841) * 100).toFixed(1)
    expect(Object.values(counts).map(share)).toEqual(['22.8', '3.1', '3.0', '3.7', '41.9', '24.7', '0.8'])
  })

  it('spends most of what is not the message on finding the code and repairing it', () => {
    const { corners, timing, alignment, check, message } = counts
    expect(corners + timing + alignment + check).toBeGreaterThan((841 - message) / 2)
  })

  it('reads 352 and 42% at first, 544 and 65% with the corner markers, 834 and 99% with all six', () => {
    const all = 841 - counts.spare
    const readouts = [counts.message, counts.message + counts.corners, all].map((on) => [on, Math.round((on / 841) * 100)])
    expect(readouts).toEqual([[352, 42], [544, 65], [834, 99]])
  })

  it('has a caption for a part switched on, a part switched off, every part, none, and nothing done yet', () => {
    const caption = (on: qr.Part[], last: qr.Part | null) => qr.partsCaption(new Set(on), last)
    expect(caption(['message'], null)).toBe('start')
    for (const part of qr.PARTS) {
      const others = qr.PARTS.filter((one) => one !== part)
      expect(caption([part], part)).toBe('on')
      expect(caption(others, part)).toBe('off')
      expect(caption([...qr.PARTS], part)).toBe('all')
      expect(caption([], part)).toBe('none')
    }
  })

  it('says true things about each part', () => {
    // The format strip is 15 bits written twice, and the square beside it that is always dark.
    expect(countBy(roles)).toMatchObject({ format: 30, dark: 1 })
    // The two timing lines alternate, beginning and ending with a dark square.
    const timing = [...squares.timing]
    for (const line of [timing.filter((square) => square < 7 * size), timing.filter((square) => square % size === 6)])
      expect(line.map((square) => modules[square])).toEqual(Array.from({ length: 13 }, (_, i) => (i + 1) % 2))
    // The message holds the header, the address and some padding.
    const stream = qr.toBits(ADDRESS, { version: 3, level: 'M' })
    if (!stream.ok) throw new Error('The address does not fit')
    expect(countBy(stream.parts.map((part) => part.kind))).toMatchObject({ mode: 1, length: 1, character: 37, padding: 5 })
  })

  it('has seven spare squares at the left edge, four of them dark', () => {
    const spare = [...roles.keys()].filter((square) => layers[square] === 'spare')
    expect(spare.map(rowAndCol(size))).toEqual([[17, 0], [18, 0], [18, 1], [19, 0], [19, 1], [20, 0], [20, 1]])
    expect(spare.filter((square) => modules[square])).toHaveLength(4)
  })

  it('has the message on the right and the check bytes on the left, each cut up by the timing lines', () => {
    const areas = (layer: qr.Layer) => {
      const left = new Set([...roles.keys()].filter((square) => layers[square] === layer))
      const found: number[][] = []
      for (const start of left) {
        const area = [start]
        left.delete(start)
        for (const square of area) {
          const col = square % size
          for (const next of [square - size, square + size, col ? square - 1 : -1, col < size - 1 ? square + 1 : -1]) {
            if (left.delete(next)) area.push(next)
          }
        }
        const cols = area.map((square) => square % size)
        found.push([area.length, Math.min(...cols), Math.max(...cols)])
      }
      return found
    }
    // Squares, first column, last column.
    expect(areas('message')).toEqual([[48, 13, 20], [304, 13, 28]])
    expect(areas('check')).toEqual([[24, 9, 12], [119, 7, 14], [65, 0, 5]])
  })

  it('has each part where its leader ends', () => {
    const ends = [[3, 0], [9, 6], [23, 24], [8, 28], [14, 27], [12, 3], [19, 0]] as const
    expect(ends.map(([row, col]) => layers[row * size + col])).toEqual(Object.keys(counts))
    // The two that end in a dot do so on a light square, where the dot can be seen.
    expect(ends.slice(4, 6).map(([row, col]) => modules[row * size + col])).toEqual([0, 0])
  })
})

describe('figure 3, Spell it in squares', () => {
  const START = 'Chai at 4 pm'
  const mustSpell = (text: string) => {
    const stream = qr.toBits(text)
    if (!stream.ok) throw new Error(`${text} is too long`)
    return stream
  }
  const STEPS = [1, 2, 3, 4, 5] as const
  /** Squares laid at steps 1 to 5. */
  const laid = (text: string) =>
    STEPS.map((step) =>
      mustSpell(text)
        .parts.filter((part) => qr.stepOf(part) <= step)
        .reduce((sum, part) => sum + part.length, 0),
    )
  const padding = (text: string) => mustSpell(text).parts.filter((part) => part.kind === 'padding').length
  const readsBack = (text: string) => {
    const read = qr.decode(mustEncode(text, { version: 1, level: 'L' }).modules)
    return read.ok ? read.text : read.reason
  }

  it('lays 20, 108, 152 and 208 of 208 squares for "Chai at 4 pm", 12 of 17 characters', () => {
    expect(laid(START)).toEqual([20, 108, 152, 208, 208])
    expect(mustSpell(START)).toMatchObject({ characterCount: 12, byteCount: 12, capacity: 17 })
    // The 12 characters fill 96 squares and leave room for 5 padding bytes.
    expect([12 * 8, padding(START)]).toEqual([96, 5])
    expect(mustSpell(START).parts.filter((part) => part.kind === 'check')).toHaveLength(7)
  })

  it('has C as byte 67, 0100 0011, on eight squares at the right edge above the 12 of the header', () => {
    const { parts, bits } = mustSpell(START)
    const first = parts.find((part) => part.kind === 'character')!
    expect(first).toMatchObject({ character: 'C', value: 67, start: 12 })
    expect(bits.subarray(12, 20).join('')).toBe('01000011')
    expect(first.squares.map(rowAndCol(21))).toEqual([
      [14, 20], [14, 19], [13, 20], [13, 19], [12, 20], [12, 19], [11, 20], [11, 19],
    ])
    const header = parts.slice(0, 2).flatMap((part) => part.squares)
    expect(header).toHaveLength(12)
    expect(parts.slice(0, 2).map(({ kind, length }) => [kind, length])).toEqual([['mode', 4], ['length', 8]])
    expect(parts.find((part) => part.kind === 'terminator')).toMatchObject({ length: 4, value: 0 })
    expect(header.map(rowAndCol(21)).every(([row, col]) => row! >= 15 && col! >= 19)).toBe(true)
    for (const text of ['a', 'Hi', ' ', 'abcdefghijklmnopq']) {
      expect(mustSpell(text).parts.find((part) => part.kind === 'character')!.squares).toEqual(first.squares)
    }
    expect(mustSpell(' ').parts[2]).toMatchObject({ character: ' ', value: 32 })
  })

  it('snakes up and down ten columns two squares wide', () => {
    const turns: number[][] = []
    for (const square of qr.placementPath(1)) {
      const [row, col] = rowAndCol(21)(square) as [number, number]
      // The timing line fills column 6, so the pairs to its left start at an odd column.
      const right = col > 6 ? col + (col % 2) : col - (col % 2) + 1
      const last = turns.at(-1)
      if (last?.[0] === right) last[2] = row
      else turns.push([right, row, row])
    }
    // Right-hand column of the pair, first row, last row.
    expect(turns).toEqual([
      [20, 20, 9], [18, 9, 20], [16, 20, 9], [14, 9, 20], [12, 20, 0],
      [10, 0, 20], [8, 12, 9], [5, 9, 12], [3, 12, 9], [1, 9, 12],
    ])
  })

  it('has the counts of the end-to-end test: "Hi" is 2 of 17 characters and 28 of 208 squares', () => {
    expect(laid('Hi')).toEqual([20, 28, 152, 208, 208])
    expect(mustSpell('Hi').characterCount).toBe(2)
    expect(laid(`${START}!`)).toEqual([20, 116, 152, 208, 208])
  })

  it('copes with no text, one character and seventeen', () => {
    expect([laid(''), padding('')]).toEqual([[12, 12, 152, 208, 208], 17])
    expect([laid('a'), padding('a')]).toEqual([[20, 20, 152, 208, 208], 16])
    expect([laid('abcdefghijklmnopq'), padding('abcdefghijklmnopq')]).toEqual([[20, 148, 152, 208, 208], 0])
    // One step for each part would have been 27 steps.
    expect(mustSpell('abcdefghijklmnopq').parts).toHaveLength(27)
  })

  it('lays 12 + 8 squares a character at step 2 and pads what 17 leave over, for every length', () => {
    for (let length = 1; length <= 17; length++) {
      expect(laid('x'.repeat(length))).toEqual([20, 12 + 8 * length, 152, 208, 208])
      expect(padding('x'.repeat(length))).toBe(17 - length)
    }
  })

  it('gives every character that can be typed the byte of its code, and the bits of that number', () => {
    for (let value = 32; value <= 126; value++) {
      const { parts, bits } = mustSpell(String.fromCharCode(value))
      expect(parts[2]).toMatchObject({ character: String.fromCharCode(value), value, start: 12, length: 8 })
      expect(parseInt(bits.subarray(12, 20).join(''), 2)).toBe(value)
    }
  })

  it('reads the finished code back', () => {
    for (const text of [START, 'Hi', 'a', '', ' ', 'abcdefghijklmnopq']) expect(readsBack(text)).toBe(text)
  })

  it('cannot be read at any step before the last, whatever the text, and reads back at that one', () => {
    const texts = [START, 'Hi', ' ', ...Array.from({ length: 18 }, (_, length) => 'zZ9~ '.repeat(4).slice(0, length))]
    for (const text of texts) {
      const [stream, code] = [mustSpell(text), mustEncode(text, { version: 1, level: 'L' })]
      const read = STEPS.map((step) => qr.decode(qr.gridAt(step, stream, code)))
      expect(read.map(({ ok }) => ok)).toEqual([false, false, false, false, true])
      expect(read[4]).toMatchObject({ text })
    }
  })

  it('draws each step on the grid: the bits laid so far, and the markers and strips of the finished code', () => {
    const [stream, code] = [mustSpell(START), mustEncode(START, { version: 1, level: 'L' })]
    const path = qr.placementPath(1)
    STEPS.slice(0, 4).forEach((step, i) => {
      const grid = qr.gridAt(step, stream, code)
      const isOn = (bit: number) => (bit < laid(START)[i]! ? stream.bits[bit] : 0)
      expect(path.map((square) => grid[square])).toEqual(path.map((_, bit) => isOn(bit)))
      const others = [...grid.keys()].filter((square) => !path.includes(square))
      expect(others.map((square) => grid[square])).toEqual(others.map((square) => code.modules[square]))
    })
    expect(qr.gridAt(5, stream, code)).toEqual(code.modules)
  })

  it('flips 104 squares at step 5, 60 of them to dark, the first letter included', () => {
    const { modules, mask, roles } = mustEncode(START, { version: 1, level: 'L' })
    const { bits } = mustSpell(START)
    const flipped = qr.placementPath(1).filter((square, bit) => modules[square] !== bits[bit])
    expect([mask, flipped.length, flipped.filter((square) => modules[square]).length]).toEqual([1, 104, 60])
    expect(qr.placementPath(1).slice(12, 20).map((square) => modules[square]).join('')).toBe('10001111')
    expect(flipped.every((square) => roles[square] === 'message' || roles[square] === 'check')).toBe(true)
  })

  it('flips some of the squares and never all of them, whatever the mask', () => {
    // Not a square of every character, though: some masks leave a few characters as they were laid.
    const { roles } = mustEncode('', { version: 1, level: 'L' })
    const flips = qr.MASKS.map((mask) => qr.applyMask(new Uint8Array(441), mask, roles).filter(Boolean).length)
    expect([Math.min(...flips), Math.max(...flips)]).toEqual([68, 132])
  })

  it('works the check bytes out from everything before them: another message byte, other check bytes', () => {
    const { bits } = mustSpell(START)
    const message = Array.from({ length: 19 }, (_, i) => parseInt(bits.subarray(i * 8, i * 8 + 8).join(''), 2))
    const checks = (bytes: number[]) => [...qr.rsEncode(Uint8Array.from(bytes), 7).subarray(19)].join()
    for (const i of message.keys()) expect(checks(message.with(i, message[i]! ^ 1))).not.toBe(checks(message))
  })

  it('keeps the path where balloon 2 points, at the foot of its sixth column, until the path is gone at step 4', () => {
    const foot = 20 * 21 + 10
    for (const text of ['', 'a', START, 'abcdefghijklmnopq']) {
      const isLeft = STEPS.map((step, i) => qr.placementPath(1).slice(laid(text)[i]).includes(foot))
      expect(isLeft).toEqual([true, true, true, false, false])
    }
  })

  it('marks what the last action laid', () => {
    const fresh = (before: qr.Spelling | null, now: qr.Spelling) =>
      qr.freshParts(mustSpell(now.text).parts, before, now).map(({ kind, character }) => character ?? kind)
    expect(fresh(null, { text: START, step: 1 })).toEqual([])
    // A letter typed at the end is the only new one, and one in the middle moves those behind it.
    expect(fresh({ text: START, step: 1 }, { text: `${START}!`, step: 2 })).toEqual(['!'])
    expect(fresh({ text: 'Asha', step: 2 }, { text: 'Aisha', step: 2 })).toEqual(['i', 's', 'h', 'a'])
    expect(fresh({ text: START, step: 1 }, { text: 'Hi', step: 2 })).toEqual(['H', 'i'])
    // Taking letters away lays nothing.
    expect(fresh({ text: 'Hi', step: 2 }, { text: 'H', step: 2 })).toEqual([])
    expect(fresh({ text: 'Hi', step: 1 }, { text: 'Hi', step: 2 })).toEqual(['i'])
    expect(fresh({ text: 'Hi', step: 2 }, { text: 'Hi', step: 3 })).toEqual(['terminator', ...Array<string>(15).fill('padding')])
    expect(fresh({ text: 'Hi', step: 3 }, { text: 'Hi', step: 4 })).toEqual(Array<string>(7).fill('check'))
    expect(fresh({ text: 'Hi', step: 4 }, { text: 'Hi', step: 5 })).toEqual([])
    expect(fresh({ text: 'Hi', step: 5 }, { text: 'Hi', step: 4 })).toEqual([])
    // Play begins again at step 1.
    expect(fresh({ text: 'Hi', step: 5 }, { text: 'Hi', step: 1 })).toEqual([])
  })

  it('has a caption for each step, and for a text with no character, one, or no room to spare', () => {
    const captions = (text: string) => STEPS.map((step) => qr.spellingCaption(step, mustSpell(text)))
    expect(captions(START)).toEqual(['first', 'letters', 'padding', 'check', 'mask'])
    expect(captions('')).toEqual(['empty', 'none', 'padding', 'check', 'mask'])
    expect(captions('a')).toEqual(['first', 'one', 'padding', 'check', 'mask'])
    expect(captions('abcdefghijklmnop')).toEqual(['first', 'letters', 'padding', 'check', 'mask'])
    expect(captions('abcdefghijklmnopq')).toEqual(['first', 'letters', 'full', 'check', 'mask'])
    expect(padding('abcdefghijklmnop')).toBe(1)
  })

  it('says how many bytes other characters take', () => {
    expect(['e', '\u00e9', '\u{1f600}'].map((character) => qr.toBytes(character).length)).toEqual([1, 2, 4])
  })
})

describe('figure 4, Corrupt a byte', () => {
  const MESSAGE = 'Seat 14B'
  const SEED = 5
  const START = [5, 7]
  const run = (checks: number, positions: readonly number[]) => qr.sendCorrupted(MESSAGE, checks, positions, SEED)
  const text = (bytes: Uint8Array) => String.fromCharCode(...bytes.subarray(0, 8))
  /** Every way to corrupt a block of this many bytes. */
  const choices = (length: number) =>
    Array.from({ length: 1 << length }, (_, bits) => Array.from({ length }, (_, i) => i).filter((i) => (bits >> i) & 1))

  it('arrives as "Seat I4W" and is repaired to "Seat 14B" with 4 check bytes', () => {
    const start = run(4, START)
    expect([text(start.received), text(start.result.bytes)]).toEqual(['Seat I4W', MESSAGE])
    expect([...start.block.subarray(8)]).toEqual([184, 20, 80, 184])
    expect(START.map((i) => [start.block[i], start.received[i]])).toEqual([[49, 73], [66, 87]])
    expect(start.result).toMatchObject({ ok: true, changed: START, limit: 2 })
    expect([start.wrong.length, start.block.length, start.outcome]).toEqual([2, 12, 'repaired'])
  })

  it('prints these check bytes at every place of the slider, and these once they are corrupted', () => {
    const every = Array.from({ length: 16 }, (_, i) => i)
    const rows = Array.from({ length: 9 }, (_, checks) => {
      const { block, received } = run(checks, every)
      return [[...block.subarray(8)], [...received.subarray(8)]]
    })
    expect(rows).toEqual([
      [[], []],
      [[68], [33]],
      [[226, 166], [135, 7]],
      [[175, 113, 154], [202, 208, 130]],
      [[184, 20, 80, 184], [221, 181, 72, 154]],
      [[95, 240, 95, 203, 127], [58, 81, 71, 233, 153]],
      [[157, 102, 170, 56, 17, 60], [248, 199, 178, 26, 247, 118]],
      [[103, 20, 80, 253, 39, 173, 16], [2, 181, 72, 223, 193, 231, 64]],
      [[174, 115, 253, 24, 92, 237, 35, 238], [203, 210, 229, 58, 186, 167, 115, 226]],
    ])
  })

  it('has this verdict and this many repairs at every place of the slider', () => {
    const slider = Array.from({ length: 9 }, (_, checks) => {
      const { outcome, result, wrong, block } = run(checks, START)
      return [checks, outcome, result.limit, `${wrong.length} of ${block.length}`]
    })
    expect(slider).toEqual([
      [0, 'unnoticed', 0, '2 of 8'],
      [1, 'beyond-repair', 0, '2 of 9'],
      [2, 'beyond-repair', 1, '2 of 10'],
      [3, 'beyond-repair', 1, '2 of 11'],
      [4, 'repaired', 2, '2 of 12'],
      [5, 'repaired', 2, '2 of 13'],
      [6, 'repaired', 3, '2 of 14'],
      [7, 'repaired', 3, '2 of 15'],
      [8, 'repaired', 4, '2 of 16'],
    ])
  })

  it('cannot repair a third wrong byte, whichever it is, until there are 6 check bytes', () => {
    const others = Array.from({ length: 12 }, (_, i) => i).filter((i) => !START.includes(i))
    expect(others).toHaveLength(10)
    for (const third of others) {
      expect(run(4, [...START, third]).outcome).toBe('beyond-repair')
      expect(run(6, [...START, third]).outcome).toBe('repaired')
    }
    // The end-to-end test taps the "e".
    expect([run(4, [...START, 1]).wrong.length, run(4, [...START, 1]).block.length]).toEqual([3, 12])
  })

  it('turns the other letters into these bytes', () => {
    const { received } = run(4, [0, 1, 2, 3, 4, 5, 6, 7])
    // Only 124 "|", 73 "I" twice and 87 "W" can be printed.
    expect([...received.subarray(0, 8)]).toEqual([124, 73, 205, 176, 134, 73, 15, 87])
  })

  it('repairs into the wrong message for 3 of the 45 pairs with 2 check bytes, "e" and the first "t" among them', () => {
    const pairs = choices(10).filter((pair) => pair.length === 2)
    expect(pairs).toHaveLength(45)
    const wrong = pairs.filter((pair) => run(2, pair).outcome === 'wrong-message')
    expect(wrong).toEqual([[1, 3], [1, 8], [6, 8]])
    // It keeps both wrong bytes and spoils the space between the words.
    const { received, result } = run(2, [1, 3])
    expect(result.changed).toEqual([4])
    expect([...result.bytes.subarray(0, 8)]).toEqual([83, 73, 97, 176, 200, 49, 52, 66])
    expect([received[4], result.bytes[4]]).toEqual([32, 200])
  })

  it('with 4 check bytes repairs any two, and takes at least five wrong bytes to give a wrong message', () => {
    for (const wrong of choices(12)) {
      const { outcome } = run(4, wrong)
      if (wrong.length === 0) expect(outcome).toBe('intact')
      else if (wrong.length <= 2) expect(outcome).toBe('repaired')
      else if (wrong.length <= 4) expect(outcome).toBe('beyond-repair')
      else expect(['beyond-repair', 'wrong-message']).toContain(outcome)
    }
  })

  it('notices nothing with no check bytes, and with one check byte misses a single combination', () => {
    for (const wrong of choices(8)) expect(run(0, wrong).outcome).toBe(wrong.length ? 'unnoticed' : 'intact')
    const missed = choices(9).filter((wrong) => run(1, wrong).outcome === 'unnoticed')
    expect(missed).toEqual([[1, 2, 4, 5, 6, 8]])
    expect(choices(9).filter((wrong) => run(1, wrong).outcome === 'beyond-repair')).toHaveLength(510)
    // From two check bytes up the wrong bytes never cancel out.
    for (const checks of [2, 3, 4, 5, 6, 7, 8]) {
      expect(choices(8 + checks).filter((wrong) => run(checks, wrong).outcome === 'unnoticed')).toEqual([])
    }
  })

  it('repairs one wrong byte for every two check bytes, wherever they are, and an odd check byte adds nothing', () => {
    for (let checks = 1; checks <= 8; checks++) {
      const repairs = Math.floor(checks / 2)
      expect(run(checks, []).result.limit).toBe(repairs)
      const few = choices(8 + checks).filter((wrong) => wrong.length > 0 && wrong.length <= repairs)
      expect(few.map((wrong) => run(checks, wrong).outcome).every((outcome) => outcome === 'repaired')).toBe(true)
    }
    // And no block is ever put right with more wrong bytes than that.
    for (const checks of [0, 1, 2, 3, 4, 5])
      for (const wrong of choices(8 + checks))
        if (run(checks, wrong).outcome === 'repaired') expect(wrong.length).toBeLessThanOrEqual(checks / 2)
  })

  it('keeps bytes that a shorter block has no room for out of the count', () => {
    expect([4, 2, 1, 0].map((checks) => run(checks, [5, 7, 9]).wrong.length)).toEqual([3, 3, 2, 2])
  })

  describe('has the caption', () => {
    const captionOf = (checks: number, positions: readonly number[]) => {
      const { outcome, wrong } = run(checks, positions)
      return qr.corruptCaption(outcome, wrong.length, checks)
    }

    it('that belongs to each place of the slider, with the two wrong bytes it starts with', () => {
      expect(Array.from({ length: 9 }, (_, checks) => captionOf(checks, START))).toEqual([
        'unnoticed', 'oneCheck', 'beyond', 'beyond', 'exact', 'odd', 'spare', 'spare', 'spare',
      ])
    })

    it('exact, odd or spare after a repair, by how many check bytes it took', () => {
      const all = (length: number) => Array.from({ length }, (_, i) => i)
      const rows = [2, 3, 4, 5, 6, 7, 8].map((checks) => all(Math.floor(checks / 2)).map((i) => captionOf(checks, all(i + 1))))
      expect(rows).toEqual([
        ['exact'],
        ['odd'],
        ['spare', 'exact'],
        ['spare', 'odd'],
        ['spare', 'spare', 'exact'],
        ['spare', 'spare', 'odd'],
        ['spare', 'spare', 'spare', 'exact'],
      ])
    })

    it('intact when nothing is wrong, whatever the slider says', () => {
      for (let checks = 0; checks <= 8; checks++) expect(captionOf(checks, [])).toBe('intact')
    })

    it('beyond after a third tap, wrong after the "e" and the first "t" with 2 check bytes', () => {
      expect(captionOf(4, [...START, 1])).toBe('beyond')
      expect(captionOf(2, [1, 3])).toBe('wrong')
    })

    it('cancelled for the one combination that a single check byte misses, and for no other state', () => {
      expect(captionOf(1, [1, 2, 4, 5, 6, 8])).toBe('cancelled')
      for (const checks of [0, 1, 2, 3, 4])
        expect(choices(8 + checks).filter((wrong) => captionOf(checks, wrong) === 'cancelled')).toHaveLength(checks === 1 ? 1 : 0)
    })

    it('beyond only with two wrong bytes or more, and oneCheck only with one check byte', () => {
      for (const checks of [0, 1, 2, 3, 4, 5])
        for (const wrong of choices(8 + checks)) {
          const caption = captionOf(checks, wrong)
          if (caption === 'beyond') expect(wrong.length).toBeGreaterThan(1)
          if (caption === 'oneCheck') expect(checks).toBe(1)
          if (caption === 'unnoticed') expect(checks).toBe(0)
        }
    })
  })

  it('says what became of each byte', () => {
    const fates = (checks: number, positions: readonly number[]) => {
      const { block, result } = run(checks, positions)
      return qr.byteFates(block, result)
    }
    const only = (length: number, fate: qr.ByteFate, positions: readonly number[]) =>
      Array.from({ length }, (_, i) => (positions.includes(i) ? fate : 'sound'))
    expect(fates(4, [])).toEqual(only(12, 'sound', []))
    expect(fates(4, START)).toEqual(only(12, 'repaired', START))
    expect(fates(4, [...START, 1])).toEqual(only(12, 'wrong', [...START, 1]))
    expect(fates(0, START)).toEqual(only(8, 'wrong', START))
    // The repair leaves both wrong bytes alone and spoils the space between the words.
    expect(fates(2, [1, 3])).toEqual(only(10, 'wrong', [1, 3, 4]))
  })

  it('never calls a message wrong whose eight letters came out right', () => {
    for (const checks of [0, 1, 2, 3, 4])
      for (const positions of choices(8 + checks)) {
        const { block, result, outcome } = run(checks, positions)
        const spoilt = qr.byteFates(block, result).slice(0, 8).includes('wrong')
        if (outcome === 'intact' || outcome === 'repaired') expect(spoilt).toBe(false)
        if (outcome === 'wrong-message') expect(spoilt).toBe(true)
      }
  })

  it('prints the characters from the space to the tilde, and nothing for any other byte', () => {
    expect([32, 33, 73, 126].map(qr.characterOf)).toEqual([' ', '!', 'I', '~'])
    expect([0, 15, 31, 127, 134, 176, 205, 255].map(qr.characterOf)).toEqual(Array(8).fill(null))
  })
})

describe('figure 5, Spread the damage', () => {
  const on = mustEncode(ADDRESS, { level: 'H', mask: 6 })
  const off = mustEncode(ADDRESS, { level: 'H', mask: 6, interleave: false })
  const scratch = (x: number, y: number) => qr.scratchSquares(37, { x, y: y - 8 }, { x, y: y + 8 }, 5)
  const START = scratch(16.5, 18.5)

  it('hides 101 squares: columns 14 to 18, rows 8 to 28', () => {
    const [rows, cols] = [0, 1].map((i) => START.map((square) => rowAndCol(37)(square)[i]!))
    expect(START).toHaveLength(101)
    expect([Math.min(...cols!), Math.max(...cols!), Math.min(...rows!), Math.max(...rows!)]).toEqual([14, 18, 8, 28])
  })

  it('costs the shuffled blocks 5, 4, 5 and 4 bytes and scans, and one unshuffled block 17, which kills it', () => {
    const shuffled = outcome(on, START)
    expect(shuffled).toMatchObject({ lost: [5, 4, 5, 4], bytes: 18, limit: 11, verdict: 'scans' })
    expect(secondReaderReads(shuffled.damaged)).toBe(true)
    expect(outcome(off, START)).toMatchObject({ lost: [0, 0, 17, 0], bytes: 17, limit: 11, verdict: 'beyond-repair' })
  })

  it('lays no two bytes of one block one after the other when shuffled, and whole blocks when not', () => {
    const blocksInOrder = ({ places }: typeof on) => {
      const order: number[] = []
      for (const place of places) if (place) order[place.step >> 3] = place.block
      return order
    }
    const shuffled = blocksInOrder(on)
    expect(shuffled).toHaveLength(134)
    expect(shuffled.every((block, i) => i === 0 || block !== shuffled[i - 1])).toBe(true)
    // Unshuffled, the bytes of a block follow one another, so the block changes only three times.
    const whole = blocksInOrder(off)
    expect(whole.filter((block, i) => i > 0 && block !== whole[i - 1])).toHaveLength(3)
  })

  it('survives unshuffled five squares to the left, with 10 of 11 repairs used', () => {
    expect(outcome(off, scratch(11.5, 18.5))).toMatchObject({ lost: [0, 0, 6, 10], bytes: 16, verdict: 'scans' })
    expect(outcome(on, scratch(11.5, 18.5))).toMatchObject({ lost: [4, 5, 5, 3], bytes: 17, verdict: 'scans' })
  })

  it('scans at all 323 places when shuffled, and at 134 of them when not', () => {
    const places = Array.from({ length: 19 }, (_, x) => x + 9.5).flatMap((x) =>
      Array.from({ length: 17 }, (_, y) => scratch(x, y + 10.5)),
    )
    expect(places).toHaveLength(323)
    const shuffled = places.map((squares) => outcome(on, squares))
    expect(countBy(shuffled.map((place) => place.verdict))).toEqual({ scans: 323 })
    const worst = shuffled.map((place) => place.worst)
    expect([Math.min(...worst), Math.max(...worst)]).toEqual([4, 6])
    // The scratch reaches one copy of the format strip at most, and no dark square of a corner marker.
    expect(shuffled.every(({ format }) => Math.min(...format) === 0 && Math.max(...format) <= 3)).toBe(true)
    expect(places.flat().some((square) => on.roles[square] === 'finder')).toBe(false)

    const whole = places.map((squares) => outcome(off, squares))
    expect(countBy(whole.map((place) => place.verdict))).toEqual({ scans: 134, 'beyond-repair': 189 })
    // It survives only where the scratch falls across more than one block.
    const survivors = whole.filter((place) => place.verdict === 'scans')
    expect(survivors.every(({ lost }) => lost.filter(Boolean).length > 1)).toBe(true)
  })

  it('needs its mask given, because the encoder would pick 6 shuffled and 2 unshuffled', () => {
    expect([codes.H.mask, mustEncode(ADDRESS, { level: 'H', interleave: false }).mask]).toEqual([6, 2])
  })

  it('lays the unshuffled blocks in four upright bands, the first at the right, with a balloon under each', () => {
    const bands = off.blocks.map((_, block) => {
      const cols = off.places.flatMap((place, square) => (place?.block === block ? [square % 37] : []))
      return [Math.min(...cols), Math.max(...cols)]
    })
    // Neighbours share a ragged edge.
    expect(bands).toEqual([[27, 36], [19, 28], [11, 20], [0, 12]])
    expect([32, 23, 15, 9].map((col) => off.places[35 * 37 + col]?.block)).toEqual([0, 1, 2, 3])
  })

  it('has captions whose words are true wherever the scratch goes', () => {
    for (let x = 9.5; x <= 27.5; x++)
      for (let y = 10.5; y <= 26.5; y++) {
        const shuffled = outcome(on, scratch(x, y))
        expect(qr.spreadCaption(shuffled.verdict, true)).toBe('on')
        // Every block has its share of "18 bytes", and "no block loses more than 5 of the 11 it can repair".
        expect(shuffled.lost.every((lost) => lost > 0 && lost <= shuffled.worst)).toBe(true)
        expect(shuffled.worst).toBeLessThan(shuffled.limit)

        const whole = outcome(off, scratch(x, y))
        const struck = whole.lost.filter(Boolean).length
        const past = whole.lost.filter((lost) => lost > whole.limit).length
        const key = qr.spreadCaption(whole.verdict, false)
        // "One block has lost 17 bytes, and it can repair only 11": one and no more, at every place that fails.
        // "It scans only because the scratch falls across two blocks": it does, and where it falls on one it never scans.
        expect([key, past]).toEqual(whole.verdict === 'scans' ? ['offScans', 0] : ['offFails', 1])
        if (key === 'offScans') expect(struck).toBe(2)
        if (struck === 1) expect(key).toBe('offFails')
        // Never a count that would need a singular, or another width in the readout.
        for (const { bytes } of [shuffled, whole]) expect(bytes).toBeGreaterThanOrEqual(12)
      }
  })

  it('is read by this page alone with the shuffle off, even when it is whole', () => {
    expect(qr.decode(off.modules, { interleave: false })).toMatchObject({ ok: true, text: ADDRESS })
    expect(qr.decode(off.modules).ok).toBe(false)
    expect([4, 5, 6, 8, 10].filter((pixels) => secondReaderReads(on.modules, pixels))).toHaveLength(5)
    expect([4, 5, 6, 8, 10].filter((pixels) => secondReaderReads(off.modules, pixels))).toHaveLength(0)
  })
})

describe('figure 6, Pick a mask', () => {
  const { M: code } = codes
  const eight = qr.compareMasks(code)
  const marks = (mask: qr.Mask, rule: qr.PenaltyMark['rule']) =>
    qr.penaltyMarks(eight[mask]!.modules).filter((mark) => mark.rule === rule)

  it('scores the eight masks like this, and the encoder keeps mask 2', () => {
    expect(eight.map(({ penalty: { runs, patches, lookalikes, balance, total } }) => [runs, patches, lookalikes, balance, total])).toEqual([
      [301, 282, 120, 0, 703],
      [287, 297, 40, 0, 624],
      [256, 237, 40, 0, 533],
      [303, 249, 80, 0, 632],
      [297, 228, 120, 10, 655],
      [272, 285, 0, 0, 557],
      [312, 258, 120, 0, 690],
      [297, 258, 200, 0, 755],
    ])
    expect(code.mask).toBe(2)
    expect(755 - 533).toBe(222)
  })

  it('reads the same address off all eight', () => {
    for (const { modules } of eight) expect(qr.decode(modules)).toMatchObject({ ok: true, text: ADDRESS })
  })

  it('has this many runs, patches and stripes to mark', () => {
    const count = (rule: qr.PenaltyMark['rule']) => qr.MASKS.map((mask) => marks(mask, rule).length)
    expect(count('runs')).toEqual([66, 65, 61, 74, 68, 66, 70, 66])
    expect(count('patches')).toEqual([94, 99, 79, 83, 76, 95, 86, 86])
    expect(count('lookalikes')).toEqual([3, 1, 1, 2, 3, 0, 3, 5])
    expect(qr.MASKS.flatMap((mask) => marks(mask, 'lookalikes').map((mark) => mark.squares.length))).toEqual(Array(18).fill(11))
  })

  it('has real corner markers behind the one stripe of mask 2 and four of the five of mask 7', () => {
    const real = (mask: qr.Mask) =>
      marks(mask, 'lookalikes').filter(({ squares }) => squares.filter((square) => code.roles[square] === 'finder').length === 7)
    expect([real(2).length, real(7).length]).toEqual([1, 4])
  })

  it('draws the pattern of a mask on a tile of 12 by 12', () => {
    const tile = qr.applyMask(new Uint8Array(144), 2, Array<qr.Role>(144).fill('message'))
    expect(tile.every((dark, square) => dark === Number((square % 12) % 3 === 0))).toBe(true)
  })

  it('flips the squares that are dark on the tile, and never one of a marker', () => {
    const plain = qr.applyMask(code.modules, code.mask, code.roles)
    const isMarker = (square: number) => ['finder', 'separator', 'alignment'].includes(code.roles[square]!)
    for (const { mask, modules } of eight) {
      const tile = qr.applyMask(new Uint8Array(144), mask, Array<qr.Role>(144).fill('message'))
      for (const [square, dark] of modules.entries()) {
        const isFlipped = dark !== plain[square]
        if (isMarker(square)) expect(isFlipped).toBe(false)
        // The format strip changes with the mask too, because it names it. A mask flips only what holds a byte or is spare.
        else if (['message', 'check', 'remainder'].includes(code.roles[square]!)) {
          const [row, col] = rowAndCol(29)(square) as [number, number]
          expect(isFlipped).toBe(tile[(row % 12) * 12 + (col % 12)] === 1)
        }
      }
    }
  })

  it('puts every other mask this many points behind mask 2', () => {
    const totals = eight.map(({ penalty }) => penalty.total)
    expect(totals.map((total) => total - totals[code.mask]!)).toEqual([170, 91, 0, 99, 122, 24, 157, 222])
  })

  it('counts a stripe whether it lies on a real corner marker or not', () => {
    const real = qr.MASKS.map((mask) => {
      const onMarker = ({ squares }: qr.PenaltyMark) => squares.filter((square) => code.roles[square] === 'finder').length === 7
      return marks(mask, 'lookalikes').filter(onMarker).length
    })
    // Of 3, 1, 1, 2, 3, 0, 3 and 5, so no caption may say that a real marker is among them, nor that one isn't.
    expect(real).toEqual([2, 1, 1, 2, 0, 0, 2, 4])
  })

  it('has the verdict "same" for all eight drawings, and "different" for any other text or a drawing that cannot be read', () => {
    expect(eight.map(({ modules }) => qr.maskVerdict(modules, ADDRESS))).toEqual(Array(8).fill('same'))
    expect(qr.maskVerdict(mustEncode('https://example.com', { level: 'M' }).modules, ADDRESS)).toBe('different')
    expect(qr.maskVerdict(new Uint8Array(841), ADDRESS)).toBe('different')
  })

  it('has a caption about the mask until the reader marks a rule, and about the rule until the next mask', () => {
    const captions = (rule: qr.MarkedRule, afterMarking: boolean) =>
      qr.MASKS.map((mask) => qr.maskCaption(mask, code.mask, rule, rule === 'none' ? 0 : marks(mask, rule).length, afterMarking))
    const aboutMasks = ['other', 'other', 'chosen', 'other', 'other', 'other', 'other', 'other']
    for (const rule of ['none', 'runs', 'patches', 'lookalikes'] as const) expect(captions(rule, false)).toEqual(aboutMasks)
    expect(captions('none', true)).toEqual(aboutMasks)
    expect(captions('runs', true)).toEqual(Array(8).fill('runs'))
    expect(captions('patches', true)).toEqual(Array(8).fill('patches'))
    // Mask 5 is the one without a stripe.
    expect(captions('lookalikes', true)).toEqual(qr.MASKS.map((mask) => (mask === 5 ? 'noLookalikes' : 'lookalikes')))
  })
})

describe('figure 7, Cover it with a logo', () => {
  /** The verdict, both answers and the caption of figure 7 for a set of covered squares. */
  const answersTo = (level: qr.Level, squares: readonly number[], afterLevelChange = false) => {
    const covered = outcome(codes[level], squares)
    const answers = qr.logoAnswers(codes[level], covered.located, qr.decode(covered.damaged))
    return { ...covered, ...answers, caption: qr.logoCaption(answers.verdict, covered.report, afterLevelChange) }
  }
  /** `percent` of the code's width, with the centre in squares and held so that the logo stays on the code. */
  const cover = (level: qr.Level, percent: number, x = codes[level].size / 2, y = x, afterLevelChange = false) => {
    const { size } = codes[level]
    const centre = qr.holdLogo({ width: percent, centre: { x: x / size, y: y / size } })
    return answersTo(level, qr.logoCover(size, { width: percent, centre }), afterLevelChange)
  }

  it('starts at 49 squares covered and 8 of 13 repairs used, found and read', () => {
    const start = cover('M', 24)
    expect(start).toMatchObject({ squares: 49, worst: 8, limit: 13, located: { found: true }, reading: 'scans', verdict: 'scans' })
    expect(secondReaderReads(start.damaged)).toBe(true)
  })

  it('gives the default logo this verdict at the other levels', () => {
    const shown = qr.LEVELS.map((level) => cover(level, 24)).map(({ squares, worst, limit, verdict }) => [squares, worst, limit, verdict])
    expect(shown).toEqual([
      [49, 9, 7, 'beyond-repair'],
      [49, 8, 13, 'scans'],
      [49, 5, 13, 'scans'],
      [81, 4, 11, 'scans'],
    ])
  })

  it('scans centred up to 20% of the width at L, 34% at M, 42% at Q and 43% at H, and never beyond', () => {
    const widest = { L: 20, M: 34, Q: 42, H: 43 }
    for (const level of qr.LEVELS) {
      for (let percent = 8; percent <= 60; percent++) {
        expect(cover(level, percent).verdict).toBe(percent <= widest[level] ? 'scans' : 'beyond-repair')
      }
    }
    // Squares covered and worst block, at the last width that scans and the first that does not.
    const edge = qr.LEVELS.map((level) =>
      [widest[level], widest[level] + 1].map((percent) => cover(level, percent)).flatMap(({ squares, worst }) => [squares, worst]),
    )
    expect(edge).toEqual([[25, 6, 49, 9], [81, 11, 121, 18], [169, 13, 225, 17], [225, 10, 289, 12]])
  })

  it('grows in jumps at M: 9 by 9 squares from 28% to 34%, 11 by 11 from 35%', () => {
    expect([27, 28, 34, 35, 40].map((percent) => Math.sqrt(cover('M', percent).squares))).toEqual([7, 9, 9, 11, 11])
    // The end-to-end test sets 40.
    expect(cover('M', 40)).toMatchObject({ located: { found: true }, reading: 'beyond-repair', verdict: 'beyond-repair' })
  })

  it('over a corner marker is not found, though it reads with 0 of 13 repairs used', () => {
    const corners = [[0, 0, 'topLeft'], [29, 0, 'topRight'], [0, 29, 'bottomLeft']] as const
    for (const [x, y, corner] of corners) {
      const covered = cover('M', 24, x, y)
      expect(covered).toMatchObject({ squares: 49, worst: 0, limit: 13, reading: 'scans', verdict: 'not-found' })
      const all = { topLeft: true, topRight: true, bottomLeft: true }
      expect(covered.located).toEqual({ ...all, [corner]: false, found: false })
    }
  })

  it('still scans in the fourth corner, with 5 of 13 repairs used, and 6 centred on the alignment marker', () => {
    expect(cover('M', 24, 29, 29)).toMatchObject({ worst: 5, verdict: 'scans' })
    expect(cover('M', 24, 22.5, 22.5)).toMatchObject({ worst: 6, verdict: 'scans' })
  })

  it('loses a corner marker when it reaches the middle row or column: 8 squares out from the centre at L and M, 10 at Q, 11 at H', () => {
    for (const [across, down] of [[-1, -1], [1, -1], [-1, 1]] as const) {
      const steps = qr.LEVELS.map((level) => {
        const centre = codes[level].size / 2
        for (let step = 0; step < centre; step++) {
          const { verdict, reading } = cover(level, 24, centre + step * across, centre + step * down)
          if (verdict !== 'scans' && verdict !== 'beyond-repair') return [step, verdict, reading]
        }
        return []
      })
      expect(steps).toEqual([8, 8, 10, 11].map((step) => [step, 'not-found', 'scans']))
    }
  })

  it('can be neither found nor read from a width of 32% at M, and hides both format copies only from 59%', () => {
    const { size } = codes.M
    const least: Partial<Record<string, number>> = {}
    for (let percent = 60; percent >= 8; percent--) {
      const half = (percent / 200) * size
      const tried = new Set<string>()
      for (let y = half; y <= size - half; y += 0.5) {
        for (let x = half; x <= size - half; x += 0.5) {
          const squares = qr.logoSquares(size, { x, y }, half * 2)
          const place = `${squares[0]} ${squares.at(-1)}`
          if (tried.has(place)) continue
          tried.add(place)
          const { located, reading, worst, limit } = outcome(codes.M, squares)
          least[`${located.found ? 'found' : 'lost'}, ${reading}`] = percent
          // Where the format is lost, so is the message: "can't be rebuilt either" is true of both.
          if (reading !== 'scans') expect(worst).toBeGreaterThan(limit)
        }
      }
    }
    // The narrowest logo that gives each pair of answers. A code that is found is never one whose format is lost.
    expect(least).toEqual({
      'found, scans': 8,
      'found, beyond-repair': 25,
      'lost, scans': 8,
      'lost, beyond-repair': 32,
      'lost, format-unreadable': 59,
    })
  })

  it('is held where all of it lies on the code, also when it grows at the edge', () => {
    expect(qr.holdLogo({ width: 24, centre: { x: 0.5, y: 0.5 } })).toEqual({ x: 0.5, y: 0.5 })
    expect(qr.holdLogo({ width: 24, centre: { x: 0, y: 1 } })).toEqual({ x: 0.12, y: 0.88 })
    expect(qr.holdLogo({ width: 60, centre: { x: 0.12, y: 0.88 } })).toEqual({ x: 0.3, y: 0.7 })
  })

  it('has the caption of each pair of answers, and says when not a byte is broken', () => {
    const shown = ({ caption, verdict, found, read }: ReturnType<typeof cover>) => [caption, verdict, found, read]
    expect(shown(cover('M', 24))).toEqual(['scans', 'scans', true, true])
    expect(shown(cover('M', 40))).toEqual(['beyond', 'beyond-repair', true, false])
    expect(shown(cover('M', 24, 0, 0))).toEqual(['lostSpared', 'not-found', false, true])
    expect(shown(cover('M', 24, 5, 7))).toEqual(['lost', 'not-found', false, true])
    expect(shown(cover('M', 45, 29, 0))).toEqual(['neither', 'neither', false, false])
    // Four squares beside a marker, and no byte lies there.
    expect(shown(cover('M', 8, 8, 8))).toEqual(['spared', 'scans', true, true])
    // A new level comes first, whatever the answers are.
    for (const [x, verdict] of [[14.5, 'scans'], [0, 'not-found']] as const)
      expect(shown(cover('M', 24, x, x, true)).slice(0, 2)).toEqual(['level', verdict])
  })

  it('takes the key presses of the end-to-end test: Shift and Up, then Shift and Left', () => {
    // From the middle to the top edge, where it covers no marker, and on into the corner.
    expect(cover('M', 24, 14.5, 4.5)).toMatchObject({ squares: 49, worst: 8, limit: 13, verdict: 'scans' })
    expect(cover('M', 24, 4.5, 4.5)).toMatchObject({ squares: 49, worst: 0, limit: 13, verdict: 'not-found', lost: 1 })
  })

  it('leaves nothing to cross out of a marker that it hides whole', () => {
    const inSight = (...logo: Parameters<typeof cover>) => {
      const { located, damaged } = cover(...logo)
      return qr.lostInSight(located, damaged)
    }
    const all = { found: false, topLeft: true, topRight: true, bottomLeft: true }
    expect(inSight('M', 24, 0, 0)).toEqual(all)
    expect(inSight('M', 24, 29, 0)).toEqual(all)
    expect(inSight('M', 24, 0, 29)).toEqual(all)
    expect(inSight('M', 24, 5, 7)).toEqual({ ...all, topLeft: false })
    expect(inSight('M', 24)).toEqual({ ...all, found: true })
  })

  describe('wherever it lies', () => {
    // Every rectangle that a logo of 8% to 60% can hide: as many rows as columns, or one more or less, at every place.
    it.each(qr.LEVELS)('has true words for its answers at level %s', (level) => {
      const code = codes[level]
      const { size } = code
      const most = Math.ceil(0.6 * size)
      const markers = new Set<string>()
      for (let rows = 2; rows <= most; rows++)
        for (const columns of [rows - 1, rows, rows + 1]) {
          if (columns < 2 || columns > most) continue
          for (let top = 0; top + rows <= size; top++)
            for (let left = 0; left + columns <= size; left++) {
              const squares = Array.from({ length: rows * columns }, (_, i) => (top + Math.floor(i / columns)) * size + left + (i % columns))
              const damaged = qr.applyDamage(code.modules, squares)
              const decoded = qr.decode(damaged)
              const located = qr.canLocate(damaged)
              const { found, read, lost } = qr.logoAnswers(code, located, decoded)
              const { changed, limit } = qr.compareDamage(code, damaged).worst
              // A message that can't be read has a block past its limit, so "can't be rebuilt" is true of it, and one that
              // can has none. Found and not read is never a lost format strip or a wrong text, which have no words here.
              const says = qr.scanVerdict(code, located, decoded)
              if (read !== changed.length <= limit || (found && !read && says !== 'beyond-repair'))
                expect.unreachable(`${rows} by ${columns} at ${top}, ${left}: ${changed.length} of ${limit}`)
              markers.add(`${read ? 'read' : 'unread'}, ${lost} lost`)
            }
        }
      // Two markers at once are only ever lost together with the message, and never three.
      const pairs = ['read, 0 lost', 'read, 1 lost', 'unread, 0 lost', 'unread, 1 lost']
      expect([...markers].sort()).toEqual(level === 'L' || level === 'M' ? [...pairs, 'unread, 2 lost'] : pairs)
    })
  })
})

describe('single squares', () => {
  it('reads the code with any one square outside the corner markers changed, either way, at all four levels', () => {
    for (const code of Object.values(codes)) {
      let tried = 0
      code.roles.forEach((role, square) => {
        if (role === 'finder') return
        const changed = code.modules.slice()
        changed[square]! ^= 1
        expect(qr.scanVerdict(code, qr.canLocate(changed), qr.decode(changed))).toBe('scans')
        tried++
      })
      expect(tried).toBe(code.size ** 2 - 147)
    }
  })

  it('is stopped by any one of 27 dark squares going light: those on the middle row and column of each marker', () => {
    // Nine squares in each marker, by row and column of the marker.
    const cross = [[0, 3], [2, 3], [3, 0], [3, 2], [3, 3], [3, 4], [3, 6], [4, 3], [6, 3]] as const
    for (const code of Object.values(codes)) {
      const far = code.size - 7
      const expected = [[0, 0], [0, far], [far, 0]]
        .flatMap(([top, left]) => cross.map(([row, col]) => (top! + row) * code.size + left! + col))
        .sort((a, b) => a - b)
      const stops = [...code.modules.keys()].filter((square) => outcome(code, [square]).verdict !== 'scans')
      expect(stops).toEqual(expected)
      expect(stops).toHaveLength(27)
    }
  })

  it('stops the second reader with the same 27 squares, though at H not in a picture of every size', () => {
    const stopped = (pixelsPerSquare: number) =>
      qr.LEVELS.map((level) => {
        const code = codes[level]
        const stops = [...code.modules.keys()].filter((square) => outcome(code, [square]).verdict !== 'scans')
        return stops.filter((square) => !secondReaderReads(qr.applyDamage(code.modules, [square]), pixelsPerSquare)).length
      })
    for (const pixels of [4, 5, 8, 10]) expect(stopped(pixels)).toEqual([27, 27, 27, 27])
    // At 6 pixels a square it still reads the level H code without 24 of them, so no sentence may say "always".
    expect(stopped(6)).toEqual([27, 27, 27, 3])
  })
})
