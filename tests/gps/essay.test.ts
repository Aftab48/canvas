/**
 * The numbers essay 3 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 */
import { describe, expect, it } from 'vitest'
import { draggedTo, moveOn, PHONE, satelliteAt, SKIES, START as AT_REST } from '@/content/phone-location/figures/drag-state'
import { CITY_SIGMA, CONFIDENCE, HELP_SEED, HELP_SPREAD, NOISE } from '@/content/phone-location/figures/shared'
import { keyTarget } from '@/kit/geometry'
import * as gps from '@/lib/gps'
import { createRandom } from '@/lib/random'

const spot = (x: number, y: number): gps.Point => ({ x, y })
const origin = spot(0, 0)
const { round, min, max, abs } = Math
const tenth = (value: number) => round(value * 10) / 10 + 0
const middle = (values: readonly number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return (sorted[(sorted.length - 1) >> 1]! + sorted[sorted.length >> 1]!) / 2
}
const countBy = <T extends string | number>(items: readonly T[]) => {
  const counts: Partial<Record<T, number>> = {}
  for (const item of items) counts[item] = (counts[item] ?? 0) + 1
  return counts
}

function solved(fix: gps.Fix): gps.Solved {
  if (!fix.ok) throw new Error(`expected a fix, got ${fix.status}`)
  return fix
}
function drawn(covariance: gps.Covariance | null): gps.Ellipse {
  const ellipse = gps.uncertainty(covariance, CONFIDENCE)
  if (!ellipse.ok) throw new Error(ellipse.status)
  return ellipse
}
const rangesOf = (signals: readonly gps.Signal[]) => signals.map((signal) => signal.range)
/** The oval of figures 1 and 6. */
function ovalFor(sats: readonly gps.Point[], phone: gps.Point): gps.Ellipse {
  const oval = gps.layoutOval(sats, phone, { sigma: NOISE, confidence: CONFIDENCE })
  if (!oval.ok) throw new Error(oval.status)
  return oval
}
const axes = (oval: gps.Ellipse) => [tenth(oval.semiMajor), tenth(oval.semiMinor)]

describe('figure 1, Drag the satellites', () => {
  const START = AT_REST.satellites
  const { narrow: NARROW, wide: WIDE } = SKIES
  /** A satellite dragged this far from the phone, in units of a drawing. */
  const place = (sky: typeof NARROW, x: number, y: number) => draggedTo(sky, spot(sky.x + x, sky.y + y))!
  /** The default layout with some satellites dragged, given in narrow units from the phone. */
  const dragged = (moved: Record<number, [number, number]>) =>
    START.map((sat, i) => (moved[i] ? place(NARROW, ...moved[i]) : sat))

  const judge = (sats: readonly gps.Point[], seed = 1) => gps.judgeLayout(sats, PHONE, { sigma: NOISE, confidence: CONFIDENCE, seed })
  function useful(sats: readonly gps.Point[], seed = 1) {
    const reading = judge(sats, seed)
    if (reading.verdict === 'no-fix') throw new Error('expected a useful fix')
    return reading
  }
  const show = (sats: readonly gps.Point[], seed = 1) => {
    const { fan, oval, miss, verdict } = useful(sats, seed)
    return [round(fan), ...axes(oval), round(oval.angle), tenth(miss), verdict]
  }

  it('starts with 238 degrees covered, the dot 4 m off and an oval reaching 11 m: a tight fix', () => {
    expect(show(START)).toEqual([238, 11, 7.5, 3, 4.1, 'tight'])
    const { fix, oval, miss } = useful(START)
    expect([tenth(fix.x), tenth(fix.y)]).toEqual([2.3, -3.4])
    expect([round(miss), round(oval.radius)]).toEqual([4, 11])
  })

  it('has the satellites at 10, 1, 6 and 7 on a clock face at rest, on both drawings, and these distances away', () => {
    expect(START.map((sat) => gps.oclock(PHONE, sat))).toEqual([10, 1, 6, 7])
    const spoken = [NARROW, WIDE].map((sky) =>
      START.map((sat) => {
        const at = satelliteAt(sky, sat)
        return [gps.oclock(sky, at), round(gps.distance(at, sky) / sky.scale)]
      }),
    )
    // The wide drawing has less room below, so it pulls C in.
    expect(spoken).toEqual([
      [[10, 789], [1, 885], [6, 854], [7, 830]],
      [[10, 789], [1, 885], [6, 811], [7, 830]],
    ])
  })

  it('has the dot 2, 6 and 3 m off after "Measure again", with the oval as it was', () => {
    expect([2, 3, 4].map((seed) => show(START, seed))).toEqual([
      [238, 11, 7.5, 3, 2.4, 'tight'],
      [238, 11, 7.5, 3, 5.5, 'tight'],
      [238, 11, 7.5, 3, 3, 'tight'],
    ])
  })

  it('turns loose, 30 m, when B is dragged across to A, and poor when both stand on one side', () => {
    expect(show(dragged({ 1: [-120, -60] }))).toEqual([144, 30.3, 7.2, -29, 8.7, 'loose'])
    expect(show(dragged({ 0: [-122, 60], 1: [-122, 110] }))).toEqual([79, 63.3, 12.7, -66, 18.7, 'poor'])
    expect(show(dragged({ 0: [-140, 180], 1: [140, 180] }))).toEqual([76, 76.5, 12.5, -90, 32.8, 'poor'])
  })

  it('gives the end-to-end drag the same words in both layouts, and a unit of pointer rounding either way', () => {
    // Narrow (60, 160) and wide (166, 148) are one place in the world.
    expect(gps.distance(place(NARROW, -120, -60), place(WIDE, 166 - 310, 148 - 220))).toBeLessThan(1e-9)
    for (const x of [-1, 0, 1]) {
      for (const y of [-1, 0, 1]) {
        const { oval, verdict } = useful(dragged({ 1: [-120 + x, -60 + y] }))
        expect([verdict, round(oval.radius)]).toEqual(['loose', 30])
      }
    }
  })

  it('turns loose under the keys too: Shift and Left, six times on B', () => {
    const pressed = [NARROW, WIDE].map((sky) => {
      let sats = START
      const seen = Array.from({ length: 6 }, () => {
        const to = keyTarget(moveOn(sky), satelliteAt(sky, sats[1]!), 'ArrowLeft', true)!
        sats = sats.map((sat, i) => (i === 1 ? draggedTo(sky, to)! : sat))
        return useful(sats).verdict
      })
      const { miss, oval, fan } = useful(sats)
      return [seen.lastIndexOf('tight') + 1, round(miss), round(oval.radius), round(360 - fan), gps.oclock(PHONE, sats[1]!), round(gps.distance(sats[1]!, PHONE))]
    })
    // Presses that leave it tight. Then, after the sixth, the two readouts, the empty part of the circle and where B is.
    expect(pressed).toEqual([
      [4, 10, 28, 203, 11, 910],
      [4, 11, 30, 208, 11, 885],
    ])
  })

  it('has a caption for each thing the end-to-end tests do', () => {
    const caption = (sats: readonly gps.Point[], last: 'none' | 'drag' | 'measure', seed = 1) => gps.layoutCaption(judge(sats, seed), last)
    expect(caption(START, 'none')).toBe('start')
    expect(caption(START, 'measure', 2)).toBe('again')
    expect(caption(START, 'drag')).toBe('tight')
    const across = dragged({ 1: [-120, -60] })
    expect([caption(across, 'drag'), round(360 - judge(across).fan)]).toEqual(['loose', 216])
    expect(caption(dragged({ 0: [-122, 60], 1: [-122, 110] }), 'drag')).toBe('poor-one-side')
    // All four in 19 degrees on the left, whatever was done last.
    const crowd = dragged({ 0: [-120, 0], 1: [-120, 14], 2: [-120, 28], 3: [-120, 42] })
    expect([judge(crowd).verdict, caption(crowd, 'drag'), caption(crowd, 'measure')]).toEqual(['no-fix', 'no-fix', 'no-fix'])
    expect(crowd.map((sat) => gps.oclock(PHONE, sat))).toEqual([9, 9, 9, 8])
    // Four in a line above the phone have a mirror image of it on their other side.
    const line = dragged({ 0: [-140, -170], 1: [-50, -170], 2: [50, -170], 3: [140, -170] })
    const { verdict, fix, other } = useful(line)
    expect([verdict, caption(line, 'drag'), round(gps.distance(fix, other!) / 100)]).toEqual(['two-places', 'two-places', 17])
  })

  it('has the phone inside the oval 19 times in 20, as its key says, whether the fix is tight, loose or poor', () => {
    for (const sats of [START, dragged({ 1: [-120, -60] }), dragged({ 0: [-122, 60], 1: [-122, 110] })]) {
      const draws = Array.from({ length: 2000 }, (_, i) => useful(sats, i + 1))
      const inside = draws.filter(({ oval, fix }) => gps.isInside(oval, fix, PHONE)).length
      expect(abs(inside / draws.length - 19 / 20)).toBeLessThan(0.015)
    }
  })

  it('feels the loss of either upper corner, because C and D stand close together below', () => {
    const without = START.map((_, i) => axes(ovalFor(START.filter((_, k) => k !== i), PHONE))[0])
    expect(without).toEqual([29.3, 31.3, 12.8, 12.1])
  })

  it('has the satellites here on the two drawings', () => {
    const stage = (sky: typeof NARROW) => START.map((sat) => satelliteAt(sky, sat)).map(({ x, y }) => [round(x), round(y)])
    expect(stage(NARROW)).toEqual([[58, 120], [300, 90], [224, 385], [118, 374]])
    expect(stage(WIDE)).toEqual([[164, 100], [454, 64], [360, 408], [236, 405]])
  })

  it('keeps every satellite at least 430 m from the phone', () => {
    expect([NARROW, WIDE].map(({ inner, scale }) => round(min(inner.x, inner.y) / scale))).toEqual([460, 433])
  })

  it('does not change the oval when a satellite moves nearer or farther in the same direction', () => {
    const random = createRandom(1)
    const { oval } = useful(START)
    for (let i = 0; i < 500; i++) {
      const moved = useful(START.map((sat) => {
        const by = random.float(0.5, 4)
        return spot(sat.x * by, sat.y * by)
      })).oval
      expect(gps.distance(spot(moved.semiMajor, moved.semiMinor), spot(oval.semiMajor, oval.semiMinor))).toBeLessThan(1e-6)
    }
    // The dot hardly moves either: still 4 m off with every distance doubled.
    expect(round(useful(START.map((sat) => spot(2 * sat.x, 2 * sat.y))).miss)).toBe(4)
  })

  /** Four satellites in these directions, in degrees. */
  const around = (...directions: number[]) =>
    directions.map((degrees) => spot(1000 * Math.cos((degrees * Math.PI) / 180), 1000 * Math.sin((degrees * Math.PI) / 180)))
  /** Where the fan of the satellites starts, the directions counted from there, and how far the oval's long axis lies
   *  from a direction, all in degrees. */
  function shape(sats: readonly gps.Point[], oval: gps.Ellipse) {
    const turns = sats.map((sat) => ((Math.atan2(sat.y, sat.x) * 180) / Math.PI + 360) % 360).sort((a, b) => a - b)
    const gaps = turns.map((turn, i) => (turns[(i + 1) % 4]! - turn + 360) % 360)
    const first = turns[(gaps.indexOf(max(...gaps)) + 1) % 4]!
    const from = turns.map((turn) => (turn - first + 360) % 360).sort((a, b) => a - b) as [number, number, number, number]
    const inner = [from[1], from[2] - from[1], from[3] - from[2]]
    const cut = inner.indexOf(max(...inner))
    const aside = (turn: number) => {
      const off = abs(oval.angle - first - turn) % 180
      return min(off, 180 - off)
    }
    return {
      toMiddle: aside(from[3] / 2),
      toSatellites: from.map(aside),
      /** The wider of the two groups left when the fan is cut at its largest gap. */
      group: max(from[cut]!, from[3] - from[cut + 1]!),
    }
  }

  it('has captions that hold over 20,000 random layouts, with the two for a poor fix parted at 90 degrees', () => {
    const random = createRandom(7)
    const rows = Array.from({ length: 20_000 }, (_, i) => {
      // Dropped on the phone's middle, a satellite stays where it was.
      const sats = START.map((sat) => place(NARROW, random.float(-148, 148), random.float(-198, 198)) ?? sat)
      const reading = judge(sats, 1 + (i % 50))
      return { sats, reading, caption: gps.layoutCaption(reading, 'drag') }
    })
    const captioned = (...keys: (typeof rows)[number]['caption'][]) =>
      rows.flatMap(({ sats, reading, caption }) =>
        keys.includes(caption) && reading.verdict !== 'no-fix' ? [{ sats, caption, fan: reading.fan, oval: reading.oval }] : [],
      )

    // A loose fix always leaves at least 150 degrees with no satellite in them, against 122 at the start.
    expect(captioned('loose').length).toBeGreaterThan(3000)
    expect(max(...captioned('loose').map(({ fan }) => fan))).toBeLessThan(210)

    const poor = captioned('poor-one-side', 'poor-two-groups')
    for (const { sats, caption, oval } of poor) {
      const { toMiddle, toSatellites, group } = shape(sats, oval)
      // The oval is at least four times longer than wide, along the middle of the fan.
      expect(oval.semiMajor / oval.semiMinor).toBeGreaterThan(4)
      expect(toMiddle).toBeLessThan(6)
      // Under 90 degrees that is towards the satellites: "knows its direction far better than its distance".
      if (caption === 'poor-one-side') expect(max(...toSatellites)).toBeLessThan(50)
      // Otherwise there are two groups, not always opposite, and the oval lies across the line from one to the other.
      else expect(group).toBeLessThan(30)
    }
    // Parted at 180 instead, about 4 poor fixes in 10 would get the wrong caption.
    const misplaced = poor.filter(({ fan }) => fan >= 90 && fan < 180).length / poor.length
    expect(misplaced).toBeGreaterThan(0.35)
    expect(misplaced).toBeLessThan(0.45)

    // About one layout in a hundred has a second place that the noise cannot rule out.
    const two = captioned('two-places').length / rows.length
    expect(two).toBeGreaterThan(0.005)
    expect(two).toBeLessThan(0.015)
  })

  it('leaves a phone between two groups, 170 degrees apart, unsure across the line that joins them', () => {
    const sats = around(0, 10, 160, 170)
    const { fan, oval, verdict } = useful(sats)
    expect([round(fan), verdict]).toEqual([170, 'poor'])
    // The satellites are to the right and the left, and the oval stands upright.
    expect(round(abs(oval.angle))).toBe(85)
  })

  it('can call a fix tight with every satellite on one side, so "on enough sides" is not always true', () => {
    const { fan, oval, verdict } = useful(around(0, 45, 65, 130))
    expect([round(fan), verdict, round(oval.radius)]).toEqual([130, 'tight', 22])
  })
})

describe('figure 2, One distance, one circle', () => {
  const phone = spot(359.75, 269.81)
  const readouts = (sat: gps.Point) => {
    const seconds = gps.travelTime(sat, phone)
    return [round(gps.range(seconds)), round(seconds * 1e9)]
  }

  it('starts at 450 m and 1,500 billionths of a second', () => {
    expect(readouts(origin)).toEqual([450, 1500])
    expect(gps.distance(origin, phone)).toBeCloseTo(449.69, 2)
    // The radius on the two drawings.
    expect([0.36, 0.45].map((scale) => round(449.69 * scale))).toEqual([162, 202])
  })

  it('has five dashed phones at the same distance, in these places', () => {
    const radius = gps.range(gps.travelTime(origin, phone))
    const turned = Array.from({ length: 6 }, (_, k) => {
      const angle = Math.atan2(phone.y, phone.x) + (k * Math.PI) / 3
      return spot(radius * Math.cos(angle), radius * Math.sin(angle))
    })
    for (const other of turned) expect(readouts(spot(phone.x - other.x, phone.y - other.y))).toEqual([450, 1500])
    expect(turned.map(({ x, y }) => [round(180 + 0.36 * y), round(220 - 0.36 * x)])).toEqual([
      [277, 90], [341, 239], [244, 369], [83, 350], [19, 201], [116, 71],
    ])
    expect(turned.map(({ x, y }) => [round(310 + 0.45 * x), round(220 + 0.45 * y)])).toEqual([
      [472, 341], [286, 421], [124, 299], [148, 99], [334, 19], [496, 141],
    ])
  })

  it('reads 332 m and 1,107 after the narrow drag, 540 m and 1,802 after the wide one', () => {
    const narrow = (x: number, y: number) => readouts(spot((220 - y) / 0.36, (x - 180) / 0.36))
    const wide = (x: number, y: number) => readouts(spot((x - 310) / 0.45, (y - 220) / 0.45))
    expect([narrow(180, 160), wide(310, 160)]).toEqual([[332, 1107], [540, 1802]])
    // One unit of pointer rounding moves them by up to 4 m and 13 billionths, so an end-to-end drag needs that much room.
    const off = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x, y] as const))
    const spread = (rows: number[][]) => [0, 1].map((i) => [min(...rows.map((row) => row[i]!)), max(...rows.map((row) => row[i]!))])
    expect(spread(off.map(([x, y]) => narrow(180 + x, 160 + y)))).toEqual([[328, 336], [1094, 1120]])
    expect(spread(off.map(([x, y]) => wide(310 + x, 160 + y)))).toEqual([[537, 543], [1792, 1813]])
  })

  it('goes up to 1,139 m in the far corner and down to 100 m, never off the sheet', () => {
    const corners = [-550, 550].flatMap((x) => [-415, 415].map((y) => gps.distance(spot(x, y), phone)))
    expect(round(max(...corners))).toBe(1139)
    for (let degrees = 0; degrees < 360; degrees++) {
      const angle = (degrees * Math.PI) / 180
      const pushed = gps.apart(spot(phone.x + 9 * Math.cos(angle), phone.y + 9 * Math.sin(angle)), [phone], 100)
      expect(readouts(pushed)).toEqual([100, 334])
      expect(abs(pushed.x) <= 550 && abs(pushed.y) <= 415).toBe(true)
    }
  })
})

describe('figure 3, Three circles, one point', () => {
  const [A, B, C] = [spot(-430, -60), spot(420, -120), spot(40, 400)] as const
  const PHONE = spot(-30, 120)
  type Three = [gps.Point, gps.Point, gps.Point]

  function figure(sats: Three, phone: gps.Point) {
    const ranges = sats.map((sat) => gps.measuredRange(sat, phone))
    const options = { knownClockError: 0, start: phone }
    const fix = gps.solve(sats, ranges, options)
    const other = gps.otherFix(sats, ranges, fix, { ...options, sigma: 0.1 })
    const second = gps.crossings(sats[0], ranges[0]!, sats[1], ranges[1]!)
      .reduce((far, at) => (gps.distance(at, phone) > gps.distance(far, phone) ? at : far), phone)
    const verdict = !fix.ok ? 'only touch' : other ? 'two' : 'one'
    return { ranges, fix, other, second, verdict, missC: abs(gps.distance(second, sats[2]) - ranges[2]!) }
  }
  /** How far a point is from the straight line through two others. */
  const offLine = (point: gps.Point, a: gps.Point, b: gps.Point) => gps.distance(point, gps.ontoLine(point, a, b, Infinity))

  it('starts with one place: 439, 510 and 289 m, and circle C 413 m short of the second crossing, 415 m away', () => {
    const { ranges, second, missC, verdict } = figure([A, B, C], PHONE)
    expect(ranges.map(round)).toEqual([439, 510, 289])
    expect([round(second.x), round(second.y)]).toEqual([-59, -294])
    expect([tenth(missC), round(gps.distance(second, PHONE)), verdict]).toEqual([412.8, 415, 'one'])
  })

  it('has everything here on the two drawings', () => {
    const { ranges, second } = figure([A, B, C], PHONE)
    const all = [A, B, C, PHONE, second]
    expect(all.map(({ x, y }) => [round(180 + 0.36 * y), round(220 - 0.36 * x)])).toEqual([[158, 375], [137, 69], [324, 206], [223, 231], [74, 241]])
    expect(all.map(({ x, y }) => [round(310 + 0.45 * x), round(220 + 0.45 * y)])).toEqual([[117, 193], [499, 166], [328, 400], [297, 274], [283, 88]])
    expect([0.36, 0.45].map((scale) => ranges.map((r) => round(r * scale)))).toEqual([[158, 184, 104], [197, 230, 130]])
  })

  it('has two places once C is on the line of A and B, and one place 25 m off it, where C misses by 46 m', () => {
    const on = gps.ontoLine(spot(39.1, -93.1), A, B, 20)
    const { other, missC, verdict } = figure([A, B, on], PHONE)
    expect([tenth(other!.x), tenth(other!.y), verdict]).toEqual([-59.3, -294.4, 'two'])
    // Not a clean 0, so a readout must round it before it picks a unit.
    expect(missC).toBeLessThan(1e-9)
    const length = gps.distance(A, B)
    for (const side of [-25, 25]) {
      const off = figure([A, B, spot(on.x + (side * (B.y - A.y)) / length, on.y - (side * (B.x - A.x)) / length)], PHONE)
      expect([off.verdict, round(off.missC)]).toEqual(['one', 46])
    }
  })

  it.each([
    ['narrow', spot((220 - 206) / 0.36, (146 - 180) / 0.36), [19, 37, 56]],
    ['wide', spot((328 - 310) / 0.45, (178 - 220) / 0.45), [18, 37, 56]],
  ])('goes to two places and back in the %s end-to-end test, and stays there for three presses', (_, target, misses) => {
    const on = gps.ontoLine(target, A, B, 20)
    expect(offLine(on, A, B)).toBeLessThan(1e-9)
    expect(figure([A, B, on], PHONE).verdict).toBe('two')
    const after = [10, 20, 30].map((down) => spot(on.x, on.y + down))
    expect(after.map((at) => figure([A, B, at], PHONE).verdict)).toEqual(['one', 'one', 'one'])
    expect(after.map((at) => round(figure([A, B, at], PHONE).missC))).toEqual(misses)
    // The second press is still within 20 m of the line, so without its condition the figure would pull C back.
    expect(offLine(after[1]!, A, B)).toBeLessThan(20)
  })

  it('has these outcomes over random layouts on a 10 m grid, everything 125 m apart', () => {
    const random = createRandom(3)
    const anywhere = () => spot(random.int(-55, 55) * 10, random.int(-41, 41) * 10)
    const kept = (all: gps.Point[]) => all.every((p, i) => all.every((q, k) => i === k || gps.distance(p, q) >= 125))
    let [layouts, nearly] = [0, 0]
    for (let i = 0; i < 40_000; i++) {
      const [a, b, c, phone] = [anywhere(), anywhere(), anywhere(), anywhere()]
      if (!kept([a, b, c, phone])) continue
      layouts++
      // Out of line. A second place shows up only when the satellites are nearly in line, or the phone is with A and B.
      const loose = figure([a, b, c], phone)
      expect(gps.distance(loose.fix.estimate!, phone)).toBeLessThan(1e-3)
      if (loose.other && offLine(c, a, b) > 1e-6) nearly++
      // In line: always two places, unless the phone is on the line too.
      const onto = gps.ontoLine(c, a, b, Infinity)
      if (!kept([a, b, onto, phone])) continue
      const lined = figure([a, b, onto], phone)
      expect(lined.verdict).toBe(offLine(phone, a, b) < 1e-6 ? 'only touch' : 'two')
      if (lined.other) expect(lined.missC).toBeLessThan(1e-3)
    }
    expect(layouts).toBeGreaterThan(25_000)
    // So "with the satellites in a line" is not exact in up to 2 layouts in 1,000.
    expect(nearly).toBeGreaterThan(0)
    expect(nearly / layouts).toBeLessThan(0.002)
  })

  it('says the circles only touch when phone and satellites are all in one line', () => {
    expect(figure([spot(-400, 0), spot(400, 0), spot(200, 0)], origin).fix.status).toBe('singular')
    expect(figure([spot(-400, 0), spot(400, 0), spot(200, 0)], spot(0, 10)).verdict).toBe('two')
  })
})

describe('figure 4, Turn time into distance', () => {
  const metres = (error: number) => gps.range(error * gps.NANOSECOND)
  const verdict = (error: number) => {
    const m = metres(error)
    if (m === 0) return 'right'
    if (m < 0.45) return 'ruler'
    if (m < 5) return 'less than a car'
    return m < 50 ? `cars ${round(m / 5)}` : `pitches ${round(m / 50) / 2}`
  }

  it('turns these errors into these distances', () => {
    expect([1, 2, 10, 100, 500, 1000].map((error) => metres(error).toFixed(2))).toEqual(['0.30', '0.60', '3.00', '29.98', '149.90', '299.79'])
    // The three presses of the end-to-end test: End, Home, Right.
    expect([1000, 0].map((error) => round(metres(error)))).toEqual([300, 0])
    expect(round(metres(1) * 100)).toBe(30)
  })

  it('has the verdict change here along the slider', () => {
    const changes: [number, string][] = []
    for (let error = 0; error <= 1000; error++) if (changes.at(-1)?.[1] !== verdict(error)) changes.push([error, verdict(error)])
    expect(changes).toEqual([
      [0, 'right'], [1, 'ruler'], [2, 'less than a car'],
      [17, 'cars 1'], [26, 'cars 2'], [42, 'cars 3'], [59, 'cars 4'], [76, 'cars 5'],
      [92, 'cars 6'], [109, 'cars 7'], [126, 'cars 8'], [142, 'cars 9'], [159, 'cars 10'],
      [167, 'pitches 0.5'], [251, 'pitches 1'], [417, 'pitches 1.5'], [584, 'pitches 2'], [751, 'pitches 2.5'], [918, 'pitches 3'],
    ])
    expect(verdict(500)).toBe('pitches 1.5')
  })

  it('draws the measured circle at 225 and 405 units at rest, and ends level with the third pitch', () => {
    const [sat, phone] = [origin, spot(300, 0)]
    const radius = (error: number) => gps.measuredRange(sat, phone, { clockError: error * gps.NANOSECOND })
    expect([0, 500, 1000].map((error) => [0.5, 0.9].map((scale) => round(radius(error) * scale)))).toEqual([[150, 270], [225, 405], [300, 540]])
    for (let error = 0; error <= 1000; error += 10) expect(radius(error) - 300).toBeCloseTo(metres(error), 9)
  })
})

describe("figure 5, Fix the phone's clock", () => {
  const SATS = [spot(-500, 0), spot(250, -433), spot(250, 433)] as const
  const PHONE = spot(50, 30)
  const RANGES = SATS.map((sat) => gps.measuredRange(sat, PHONE, { clockError: 500 * gps.NANOSECOND })) as [number, number, number]
  const correct = (billionths: number) => gps.correctClock(SATS, RANGES, billionths * gps.NANOSECOND)
  const excess = (radii: readonly (number | null)[]) => radii.map((radius, i) => radius! - gps.distance(SATS[i]!, PHONE))
  const fix = solved(gps.solve(SATS, RANGES, { start: { x: -300, y: 250, bias: 0 } }))
  const steps = fix.iterations.filter((step, i) => i === 0 || step.moved >= 1)
  const slider = Array.from({ length: 51 }, (_, i) => i * 20)

  it('starts with each circle 150 m too big, by the same amount to the millimetre at every place of the slider', () => {
    expect(correct(0).state).toBe('too-big')
    expect(excess(RANGES).map(tenth)).toEqual([149.9, 149.9, 149.9])
    for (const n of slider) {
      const [first, ...rest] = excess(correct(n).radii)
      for (const other of rest) expect(abs(other - first!)).toBeLessThan(1e-3)
      expect(first).toBeCloseTo((500 - n) * 0.299792458, 6)
    }
  })

  it('meets at 500 and at no other of the 51 places', () => {
    for (const n of slider) expect(correct(n).state).toBe(n < 500 ? 'too-big' : n > 500 ? 'too-small' : 'meet')
    // What the readout says at 100, the two places beside the answer, and 600.
    expect([100, 480, 520, 600].map((n) => round(excess(correct(n).radii)[0]!) + 0)).toEqual([120, 6, -6, -30])
    expect(abs(excess(correct(500).radii)[0]!)).toBeLessThan(1e-9)
  })

  it('has every two circles crossing from 0 to 640 and not from 660 on', () => {
    expect(slider.filter((n) => correct(n).gap === null)).toEqual(slider.filter((n) => n >= 660))
  })

  it('solves in three visible steps, takes off too much first, then grows back', () => {
    expect(steps.map((step) => [tenth(step.x), tenth(step.y), tenth(gps.nanoseconds(step.bias)), tenth(step.moved)])).toEqual([
      [-300, 250, 0, 0],
      [-58.8, 68.2, 605.6, 352.4],
      [46.2, 25.4, 523.8, 116],
      [50, 30, 500.1, 9.3],
    ])
    expect(steps.map((step) => round(gps.nanoseconds(step.bias)))).toEqual([0, 606, 524, 500])
    // Where the thumb of the slider stands.
    expect(steps.map((step) => round(gps.nanoseconds(step.bias) / 20) * 20)).toEqual([0, 600, 520, 500])
    expect(steps.map((step) => correct(gps.nanoseconds(step.bias)).state)).toEqual(['too-big', 'too-small', 'too-small', 'meet'])
    expect(steps.map((step) => round(excess(step.radii)[0]!) + 0)).toEqual([150, -32, -7, 0])
    for (const step of steps) {
      correct(gps.nanoseconds(step.bias)).radii.forEach((radius, i) => expect(radius).toBeCloseTo(step.radii[i]!, 6))
    }
    // "The guess is almost there": 6 m from the phone after the second step.
    expect(round(gps.distance(steps[2]!, PHONE))).toBe(6)
    for (const residual of fix.residuals) expect(residual).toBeCloseTo(0, 6)
  })

  it('has everything here on the two drawings', () => {
    const narrow = ({ x, y }: gps.Point) => [round(180 + 0.34 * y), round(180 - 0.34 * x)]
    const wide = ({ x, y }: gps.Point) => [round(320 + 0.44 * x), round(220 + 0.44 * y)]
    const all = [...SATS, PHONE]
    expect(all.map(narrow)).toEqual([[180, 350], [33, 95], [327, 95], [190, 163]])
    expect(all.map(wide)).toEqual([[100, 220], [430, 29], [430, 411], [342, 233]])
    expect([0.34, 0.44].map((scale) => RANGES.map((r) => round(r * scale)))).toEqual([[238, 222, 204], [308, 288, 264]])
    const ends = SATS.map((sat, i) => {
      const share = RANGES[i]! / gps.distance(sat, PHONE)
      return spot(sat.x + (PHONE.x - sat.x) * share, sat.y + (PHONE.y - sat.y) * share)
    })
    expect(ends.map(narrow)).toEqual([[193, 112], [237, 183], [145, 186]])
    expect(ends.map(wide)).toEqual([[408, 237], [316, 294], [313, 174]])
  })
})

describe('figure 6, Bunch them up', () => {
  const START = [225, 315, 405, 495]
  const GAP = 25
  const onRing = (degrees: number) => spot(1000 * Math.cos((degrees * Math.PI) / 180), 1000 * Math.sin((degrees * Math.PI) / 180))
  const SEEDS = Array.from({ length: 20 }, (_, i) => 78 + i)

  const ovalOf = (angles: readonly number[]) => ovalFor(angles.map(onRing), origin)
  function cloud(angles: readonly number[]) {
    const sats = angles.map(onRing)
    const oval = ovalOf(angles)
    const places = SEEDS.map((seed) => solved(gps.solve(sats, rangesOf(gps.measure(sats, origin, { sigma: NOISE, seed })), { start: origin })).estimate)
    const misses = places.map((at) => gps.distance(at, origin))
    return {
      inside: places.filter((at) => gps.isInside(oval, origin, at)).length,
      within: misses.filter((miss) => miss <= oval.radius).length,
      farthest: max(...misses),
    }
  }
  const show = (angles: readonly number[]) => {
    const oval = ovalOf(angles)
    const { inside, farthest } = cloud(angles)
    return [round(gps.fan(angles.map(onRing), origin)), ...axes(oval), oval.grade, tenth(oval.radius / ovalOf(START).radius), inside, round(farthest)]
  }
  /** Every ring order on a grid of gaps. Turning the whole ring only turns the picture, so the first stands still. */
  function* reachable(step: number) {
    for (let a = GAP; a <= 285; a += step) {
      for (let b = GAP; a + b <= 310; b += step) for (let c = GAP; a + b + c <= 335; c += step) yield [0, a, a + b, a + b + c]
    }
  }

  it('has these readouts in the rest state, on the way, and in the tightest bunch', () => {
    // Degrees covered, long and short half axis, grade, times the rest state, specks inside the oval, farthest speck.
    expect([START, [315, 340, 405, 495], [0, 25, 50, 135], [40, 65, 90, 135], [60, 85, 110, 135]].map(show)).toEqual([
      [270, 8.7, 8.7, 'tight', 1, 19, 10],
      [180, 14.9, 7.6, 'tight', 1.7, 18, 17],
      [135, 26.2, 8.6, 'loose', 3, 18, 31],
      [95, 42.3, 11.1, 'loose', 4.9, 18, 49],
      [75, 66.9, 13.4, 'poor', 7.7, 19, 72],
    ])
  })

  it('goes from 9 m to 67 m, more than 7 times, by the readouts and by the exact values', () => {
    const [rest, tightest] = [ovalOf(START), ovalOf([60, 85, 110, 135])]
    expect([round(rest.radius), round(tightest.radius)]).toEqual([9, 67])
    expect([Math.floor(67 / 9), Math.floor(tightest.radius / rest.radius)]).toEqual([7, 7])
    // The library's own "times worse" divides the dilutions instead.
    expect(tenth(tightest.dilution!.horizontal / gps.bestDilution(4))).toBe(5.6)
  })

  it('reaches the tightest bunch in the end-to-end test: nine presses of 20 degrees and eight of 2', () => {
    let angles = START
    for (const by of [...Array<number>(9).fill(20), ...Array<number>(8).fill(2)]) angles = gps.bunch(angles, 0, angles[0]! + by, GAP)
    expect(angles).toEqual([421, 446, 471, 496])
    expect(show(angles)).toEqual([75, 66.9, 13.4, 'poor', 7.7, 19, 72])
  })

  it('has an oval in every reachable layout, never past 67 m, with never under 75 degrees covered (5 degree grid)', () => {
    let layouts = 0
    let [widest, narrowest, evenest] = [0, 360, 360]
    for (const angles of reachable(5)) {
      layouts++
      const { radius } = ovalOf(angles)
      const fan = gps.fan(angles.map(onRing), origin)
      widest = max(widest, radius)
      narrowest = min(narrowest, fan)
      if (round(radius) / 9 < 1.5) evenest = min(evenest, fan)
    }
    expect([layouts, tenth(widest), round(narrowest)]).toEqual([26_235, 66.9, 75])
    // The largest oval is 107 of the 150 units to a satellite.
    expect(round(widest * 1.6)).toBe(107)
    // The caption for a ratio under 1.5 covers layouts with all four satellites in 175 degrees, not "most sides".
    expect(round(evenest)).toBe(175)
  })

  it('keeps 18 to 20 of the readings inside the oval, and none past 72 m, in every reachable layout (10 degree grid)', () => {
    const clouds = [...reachable(10)].map(cloud)
    expect(clouds).toHaveLength(3654)
    expect(Object.keys(countBy(clouds.map(({ inside }) => inside)))).toEqual(['18', '19', '20'])
    expect(min(...clouds.map(({ within }) => within))).toBe(18)
    expect(round(max(...clouds.map(({ farthest }) => farthest)))).toBe(72)
    // Turning the ring turns the readings with it.
    expect(cloud([100, 125, 150, 175]).farthest).toBeCloseTo(cloud([60, 85, 110, 135]).farthest, 6)
  })

  it('passes through readouts that are exactly 2, 3, 4, 5, 6 and 7 times 9 m, where "more than" is wrong', () => {
    const layouts = [[0, 25, 56, 201], [0, 25, 50, 131], [0, 25, 50, 105], [0, 25, 52, 321], [0, 25, 50, 83], [0, 25, 50, 77]]
    expect(layouts.map((angles) => round(ovalOf(angles).radius))).toEqual([18, 27, 36, 45, 54, 63])
  })
})

import * as cityMap from '@/content/phone-location/figures/city-map'
import * as cityState from '@/content/phone-location/figures/city-state'
import { toStage as placeOn } from '@/content/phone-location/figures/shared'
import { phoneLocationFigure7 } from '@/strings/en'

describe('figure 7, Walk into the city', () => {
  const { CITY, FIRST, LAST, MODEL, ROUGH_REACH, SHEETS } = cityState
  const START = cityState.START.phone
  const judge = (phone: gps.Point, help = false, reflections = true) => gps.judgeCity(CITY, phone, { help, reflections }, MODEL)

  /** With the help on the library also says what the satellites give alone, which is what the figure shows with it off. */
  function figure(phone: gps.Point, reflections = true) {
    const { dot, ...rest } = judge(phone, true, reflections)
    return { ...rest, helped: dot, code: rest.signals.map(({ state }) => ({ direct: 'd', reflected: 'r', blocked: 'b' })[state]).join('') }
  }
  type Outcome = ReturnType<typeof figure>
  const show = (dot: gps.CityDot | null) => dot && [tenth(dot.miss), round(dot.oval.radius)]

  const over = <T>(from: gps.Point, to: gps.Point, step: number, at: (place: gps.Point) => T) => {
    const all: T[] = []
    for (let x = from.x; x <= to.x; x += step) for (let y = from.y; y <= to.y; y += step) all.push(at(spot(x, y)))
    return all
  }
  const walk = (from: gps.Point, to: gps.Point, step: number, reflections = true) => over(from, to, step, (place) => figure(place, reflections))
  const outdoors = (all: Outcome[]) => all.filter((at) => !at.isIndoors)
  const misses = (all: Outcome[], who: 'alone' | 'helped') => all.flatMap((at) => at[who]?.miss ?? [])
  /** Everywhere the handle can go, in the 2 m steps of the arrow keys. */
  const everywhere = walk(FIRST, LAST, 2)
  const unreflected = walk(FIRST, LAST, 2, false)

  it.each([
    ['open ground', 90, 180, 'dddddb', [3.8, 36], [9.3, 29]],
    ['the default', 166, 180, 'rdddbb', [32.3, 55], [10, 37]],
    ['close by luck', 182, 180, 'bdddbb', [5.7, 138], [18.3, 46]],
    ['after the drag', 246, 180, 'bbdrdb', [96.2, 138], [18.9, 45]],
    ['five late signals', 270, 180, 'rrrrbr', [6.2, 35], [2.8, 28]],
    ['deeper in', 310, 180, 'rdbbbd', [71.4, 96], [16.3, 43]],
    ['a dot off the map', 220, 140, 'bbbrdr', [170.8, 95], [46.7, 45]],
    ['inside building 1', 200, 120, 'bbbbbb', null, [23.6, 49]],
  ])('%s, (%i, %i)', (_, x, y, code, alone, helped) => {
    const at = figure(spot(x, y))
    expect([at.code, show(at.alone), show(at.helped)]).toEqual([code, alone, helped])
    expect(show(judge(spot(x, y)).dot)).toEqual(alone)
  })

  it('has no fix after the drag with reflections off, until the help is on', () => {
    const at = figure(spot(246, 180), false)
    expect([at.code, at.heard, show(at.alone), show(at.helped)]).toEqual(['bbdbdb', 2, null, [11.7, 49]])
  })

  it('starts with 4 of 6 signals, one of them 44 m late, two blocked, and the dot 32 m off', () => {
    const { signals, heard, late, blocked, dot, verdict } = judge(START)
    expect([heard, late, blocked, round(dot!.miss), dot!.isHeld, verdict]).toEqual([4, 1, 2, 32, true, 'jumped'])
    expect(axes(dot!.oval).map(round)).toEqual([55, 32])
    expect(round(signals[0]!.extra)).toBe(44)
    expect(signals[0]).toMatchObject({ blockedBy: 2, reflectedBy: 0 })
    // It is the late signal that puts it there: without that one the dot would be 6 m off.
    expect(round(judge(START, false, false).dot!.miss)).toBe(6)
    expect(figure(spot(246, 180)).signals.map((signal) => round(signal.extra))).toEqual([0, 0, 0, 37, 0, 0])
    expect(round(figure(spot(310, 180)).signals[0]!.extra)).toBe(48)
  })

  it('has everything here on the two drawings', () => {
    const { signals, dot } = judge(START)
    const whole = ({ x, y }: gps.Point) => [round(x), round(y)]
    const drawing = (name: 'narrow' | 'wide') => {
      const drawn = cityMap.signalsOn(name, signals)
      return {
        // Where the first leg comes in over the inner frame.
        glyphs: drawn.map(({ points }) => whole(points[0])),
        bounce: whole(drawn[0]!.points[1]!),
        crosses: [drawn[4]!, drawn[5]!].map(({ points }) => whole(points[1]!)),
        phone: whole(placeOn(SHEETS[name], START)),
        dot: whole(placeOn(SHEETS[name], dot!.at)),
      }
    }
    expect(drawing('narrow')).toEqual({
      glyphs: [[334, 59], [334, 299], [247, 406], [51, 406], [26, 215], [56, 14]],
      bounce: [150, 227],
      crosses: [[90, 231], [100, 99]],
      phone: [180, 254],
      dot: [191, 284],
    })
    expect(drawing('wide')).toEqual({
      glyphs: [[636, 422], [329, 422], [36, 376], [150, 18], [438, 18], [779, 18]],
      bounce: [420, 184],
      crosses: [[414, 112], [574, 124]],
      phone: [387, 220],
      dot: [351, 234],
    })
    expect(axes(dot!.oval).map((half) => round(half * 1.2))).toEqual([66, 38])
  })

  it('moves the 96 m of the end-to-end drag by 3 m for each metre across, so only the keys reach it exactly', () => {
    // Four presses of Shift and the arrow that points into the city.
    expect(round(figure(spot(166 + 4 * 20, 180)).alone!.miss)).toBe(96)
    const near = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => figure(spot(246 + x, 180 + y))))
    const range = (values: number[]) => [round(min(...values)), round(max(...values))]
    expect([range(misses(near, 'alone')), range(misses(near, 'helped'))]).toEqual([[93, 99], [19, 19]])
    expect(new Set(near.map((at) => `${at.heard} ${at.alone!.isHeld}`))).toEqual(new Set(['3 true']))
  })

  it('has a rough place 24 m out to the same side everywhere, with a circle of 49 m', () => {
    for (const phone of [START, FIRST, LAST]) {
      const coarse = judge(phone, true).rough!
      expect([round(coarse.x - phone.x), round(coarse.y - phone.y), round(gps.distance(coarse, phone))]).toEqual([16, -17, 24])
    }
    expect(round(ROUGH_REACH)).toBe(49)
  })

  it('says in its description what the model was told', () => {
    expect(MODEL).toMatchObject({ noise: { sigma: NOISE }, trust: CITY_SIGMA, help: { sigma: HELP_SPREAD, seed: HELP_SEED } })
    expect([NOISE, CITY_SIGMA, HELP_SPREAD]).toEqual([5, 20, 20])
    expect(phoneLocationFigure7.description('corner', '', null, false)).toContain(
      'timing noise of 5 metres, a phone that allows for 20 metres of error in each signal, and a Wi-Fi and cell guess that is always 24 metres out, to the same side, with a spread of 20 metres.',
    )
  })

  it('over the city area, 2 m grid: 10% without a fix, then 30 and 248 m alone, 19 and 57 m with help', () => {
    const city = outdoors(walk(spot(180, 90), spot(350, 270), 2))
    const [alone, helped] = [misses(city, 'alone'), misses(city, 'helped')]
    expect([city.length, round(100 * (1 - alone.length / city.length)), helped.length]).toEqual([5332, 10, 5332])
    expect([round(middle(alone)), round(max(...alone)), round(middle(helped)), round(max(...helped))]).toEqual([30, 248, 19, 57])
    // The help makes the dot worse in 23% of the places that had one.
    const both = city.filter((at) => at.alone)
    expect(round((100 * both.filter((at) => at.helped!.miss > at.alone!.miss).length) / both.length)).toBe(23)
  })

  it('has worse places than those between the steps and beside the city area: 253 m alone and 64 m with help', () => {
    expect([misses(everywhere, 'alone'), misses(everywhere, 'helped')].map((all) => round(max(...all)))).toEqual([248, 63])
    const finer = outdoors(walk(FIRST, LAST, 1))
    expect([misses(finer, 'alone'), misses(finer, 'helped')].map((all) => round(max(...all)))).toEqual([253, 64])
  })

  it('in the open, x up to 150: 4 m alone and 9 m with help in the middle', () => {
    const open = walk(FIRST, spot(150, 294), 2)
    expect([round(middle(misses(open, 'alone'))), round(middle(misses(open, 'helped')))]).toEqual([4, 9])
    // Worse with the help at 99% of the places.
    expect(round((100 * open.filter((at) => at.helped!.miss > at.alone!.miss).length) / open.length)).toBe(99)
  })

  it('fails only for want of signals, hears nothing indoors, and always has a fix with the help', () => {
    for (const all of [everywhere, unreflected])
      for (const at of all) {
        expect(at.alone === null).toBe(at.heard < 3)
        if (at.isIndoors) expect(at.heard).toBe(0)
        expect(at.helped).not.toBeNull()
      }
    expect(round(max(...everywhere.flatMap((at) => at.alone?.oval.radius ?? [])))).toBe(197)
  })

  describe('its captions, at every step of the arrow keys', () => {
    /** Every place with the help off, by the caption it gets once the reader has done something. */
    const by = (reflections: boolean) => {
      const places = new Map<gps.CityCaption, gps.CityReading[]>()
      for (const reading of over(FIRST, LAST, 2, (place) => judge(place, false, reflections))) {
        const caption = gps.cityCaption(reading, false)
        places.set(caption, [...(places.get(caption) ?? []), reading])
      }
      return places
    }
    const [on, off] = [by(true), by(false)]
    const both = (caption: gps.CityCaption) => [...(on.get(caption) ?? []), ...(off.get(caption) ?? [])]

    it('blames late signals for a dot that leaves the phone outside its oval, and more often than not it is just one', () => {
      const outside = both('outside')
      expect(countBy(outside.map(({ late }) => late))).toEqual({ 1: 1403, 2: 772, 3: 129, 4: 2 })
      expect(new Set(outside.map(({ verdict }) => verdict))).toEqual(new Set(['wrong']))
      expect(round(min(...outside.map(({ dot }) => dot!.miss)))).toBe(27)
    })

    it('has three or more late signals and a close dot where the clock takes the blame for at least half of the delay', () => {
      const shared = both('shared')
      expect(countBy(shared.map(({ late }) => late))).toEqual({ 3: 101, 5: 7 })
      for (const { signals, late, dot, verdict } of shared) {
        const delay = signals.reduce((sum, { extra }) => sum + extra, 0) / late
        expect(dot!.at.bias! / delay).toBeGreaterThan(0.5)
        expect(verdict).toBe('close')
      }
    })

    it('counts one to five late signals where the oval still holds the phone', () => {
      expect(Object.keys(countBy(both('late').map(({ late }) => late)))).toEqual(['1', '2', '3', '4', '5'])
    })

    it('counts two or three blocked signals, and the phone is less sure than with all six', () => {
      const blocked = both('blocked')
      expect(Object.keys(countBy(blocked.map((reading) => reading.blocked)))).toEqual(['2', '3'])
      for (const { signals, dot } of blocked.filter((_, i) => i % 20 === 0)) {
        const phone = signals[4]!.state === 'direct' ? signals[4]!.path[1]! : null
        if (!phone) continue
        const all = gps.solve(CITY.satellites, rangesOf(gps.measure(CITY.satellites, phone)), { start: phone, sigma: CITY_SIGMA })
        expect(dot!.oval.radius).toBeGreaterThan(drawn(all.covariance).radius)
      }
    })

    it('counts five or six clear signals, in the open and between the buildings, and the dot is under 5 m off', () => {
      const clear = both('clear')
      expect(countBy(on.get('clear')!.map(({ heard }) => heard))).toEqual({ 5: 4958, 6: 47 })
      expect(Object.keys(countBy(clear.map(({ heard }) => heard)))).toEqual(['5', '6'])
      expect(max(...clear.map(({ dot }) => dot!.miss))).toBeLessThan(5)
      // One such place is in the gap between buildings 3 and 4.
      expect(figure(spot(260, 220))).toMatchObject({ code: 'ddbddd', heard: 5, isIndoors: false })
    })

    it('says that nothing gets through indoors only, and that too little does outdoors only', () => {
      expect(both('indoors').every(({ isIndoors, heard, verdict }) => isIndoors && !heard && verdict === 'no-fix-indoors')).toBe(true)
      const few = [on, off].map((places) => countBy(places.get('too-few')!.map(({ heard }) => heard)))
      // None of the six is heard outdoors only with the reflections off.
      expect(few).toEqual([{ 1: 86, 2: 466 }, { 0: 10, 1: 1027, 2: 2105 }])
      expect(both('too-few').every(({ isIndoors, verdict }) => !isIndoors && verdict === 'no-fix')).toBe(true)
      expect(both('no-fix')).toEqual([])
    })

    it('with the help on compares two dots, and says so where they are equally far off or where there is only one', () => {
      const captions = [true, false].map((reflections) =>
        countBy(over(FIRST, LAST, 2, (place) => gps.cityCaption(judge(place, true, reflections), false))),
      )
      expect(captions).toEqual([
        { help: 14853, 'help-same': 1306, 'help-needed': 552, 'help-only': 2494 },
        { help: 11823, 'help-same': 1746, 'help-needed': 3132, 'help-only': 2504 },
      ])
      // The rough place alone is as far off everywhere.
      expect(round(judge(spot(200, 120), true).dot!.miss)).toBe(24)
    })
  })
})

describe('the sentences between the figures', () => {
  it('has radio cover 30 cm in a billionth of a second and 300 m in a millionth, at 299,792 km a second', () => {
    expect([gps.range(1e-9).toFixed(2), round(gps.range(1e-6)), Math.floor(gps.SPEED_OF_LIGHT / 1000)]).toEqual(['0.30', 300, 299_792])
  })

  it('takes 67 thousandths of a second from 20,200 km up, one and a half times the width of the Earth', () => {
    expect(round(gps.travelTime(origin, spot(0, 20_200_000)) * 1000)).toBe(67)
    expect((20_200 / 12_756).toFixed(2)).toBe('1.58')
  })

  it('has radio travel more than 11 km in 38 millionths of a second', () => {
    expect([38, 38.57].map((millionths) => tenth(gps.range(millionths * 1e-6) / 1000))).toEqual([11.4, 11.6])
  })

  it('has the orbit message take 30 seconds at 50 bits a second, for 188 bytes', () => {
    expect([1500 / 50, round(1500 / 8)]).toEqual([30, 188])
  })

  it('compares the study averages the way the prose does: one large car, and three or four', () => {
    expect([round(4.9), round(16.8), tenth(16.8 / 4.9)]).toEqual([5, 17, 3.4])
  })
})
