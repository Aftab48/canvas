/**
 * The numbers essay 3 prints, worked out by the library from the exact inputs its figures use. A caption, a readout, a
 * description, an end-to-end test or a sentence may state a number only if it is pinned here. If one of these fails,
 * the words that quote it are wrong too.
 */
import { describe, expect, it } from 'vitest'
import { GAP, reduce as turnOn, RINGS, SEEDS, START as RING_AT_REST } from '@/content/phone-location/figures/bunch-state'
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
    const { radius, took } = gps.oneSignal(sat, phone)
    return [round(radius), round(took)]
  }

  it('starts at 450 m and 1,500 billionths of a second', () => {
    expect(readouts(origin)).toEqual([450, 1500])
    expect(gps.distance(origin, phone)).toBeCloseTo(449.69, 2)
    // The radius on the two drawings.
    expect([0.36, 0.45].map((scale) => round(449.69 * scale))).toEqual([162, 202])
  })

  it('has five dashed phones at the same distance, in these places', () => {
    // Closer together only on a circle larger than this one, which has a radius of 450 m.
    const turned = [phone, ...gps.oneSignal(origin, phone, 450).others]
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

  it('reads 314 m and 1,046 after two presses of Shift and Up on the narrow drawing, 592 m and 1,974 on the wide one', () => {
    // 100 m a press. On the narrow drawing the sheet is turned, so that up is right in the world.
    expect([spot(200, 0), spot(0, -200)].map(readouts)).toEqual([[314, 1046], [592, 1974]])
  })

  it('goes up to 1,136 m in the far corner and down to 100 m, never off the sheet', () => {
    const corners = [-550, 550].flatMap((x) => [-410, 410].map((y) => spot(x, y)))
    expect(readouts(corners[0]!)).toEqual([1136, 3788])
    expect(max(...corners.map((at) => gps.distance(at, phone)))).toBe(gps.distance(corners[0]!, phone))
    for (let degrees = 0; degrees < 360; degrees++) {
      const angle = (degrees * Math.PI) / 180
      const pushed = gps.apart(spot(phone.x + 9 * Math.cos(angle), phone.y + 9 * Math.sin(angle)), [phone], 100)
      expect(readouts(pushed)).toEqual([100, 334])
      expect(abs(pushed.x) <= 550 && abs(pushed.y) <= 410).toBe(true)
    }
  })
})

describe('figure 3, Three circles, one point', () => {
  // Where content/phone-location/figures/circles-state.ts starts. Its own test compares the two.
  const [A, B, C] = [spot(-430, -60), spot(420, -120), spot(40, 400)] as const
  const PHONE = spot(-30, 120)
  /** What the figure shows for a layout. */
  const show = (a: gps.Point, b: gps.Point, c: gps.Point, phone: gps.Point) => {
    const reading = gps.judgeCrossings([a, b, c], phone)
    return { ...reading, caption: gps.crossingsCaption(reading) }
  }
  /** How far a point is from the straight line through two others. */
  const offLine = (point: gps.Point, a: gps.Point, b: gps.Point) => gps.distance(point, gps.ontoLine(point, a, b, Infinity))

  it('starts with one place: 439, 510 and 289 m, and circle C 413 m short of the second crossing, 415 m away', () => {
    const { ranges, second, away, miss, verdict, caption, inLine } = show(A, B, C, PHONE)
    expect(ranges.map(round)).toEqual([439, 510, 289])
    expect([round(second.x), round(second.y)]).toEqual([-59, -294])
    expect([round(miss), round(away), verdict, caption, inLine]).toEqual([413, 415, 'one-place', 'one-place', false])
  })

  it('has everything here on the two drawings', () => {
    const { ranges, second } = show(A, B, C, PHONE)
    const all = [A, B, C, PHONE, second]
    expect(all.map(({ x, y }) => [round(180 + 0.36 * y), round(220 - 0.36 * x)])).toEqual([[158, 375], [137, 69], [324, 206], [223, 231], [74, 241]])
    expect(all.map(({ x, y }) => [round(310 + 0.45 * x), round(220 + 0.45 * y)])).toEqual([[117, 193], [499, 166], [328, 400], [297, 274], [283, 88]])
    expect([0.36, 0.45].map((scale) => ranges.map((r) => round(r * scale)))).toEqual([[158, 184, 104], [197, 230, 130]])
  })

  it('has two places once C is on the line of A and B, and one place 25 m off it, where C misses by 46 m', () => {
    const on = gps.ontoLine(spot(39.1, -93.1), A, B, 20)
    const { second, away, miss, verdict, caption, inLine } = show(A, B, on, PHONE)
    expect([tenth(second.x), tenth(second.y), round(away)]).toEqual([-59.3, -294.4, 415])
    expect([miss, verdict, caption, inLine]).toEqual([0, 'two-places', 'two-places', true])
    const length = gps.distance(A, B)
    for (const side of [-25, 25]) {
      const off = show(A, B, spot(on.x + (side * (B.y - A.y)) / length, on.y - (side * (B.x - A.x)) / length), PHONE)
      expect([off.verdict, round(off.miss)]).toEqual(['one-place', 46])
    }
  })

  it.each([
    ['narrow', spot((220 - 206) / 0.36, (146 - 180) / 0.36), [19, 37, 56]],
    ['wide', spot((328 - 310) / 0.45, (178 - 220) / 0.45), [18, 37, 56]],
  ])('goes to two places and back in the %s end-to-end test, and stays there for three presses', (_, target, misses) => {
    const on = gps.ontoLine(target, A, B, 20)
    expect(offLine(on, A, B)).toBeLessThan(1e-9)
    expect(show(A, B, on, PHONE).verdict).toBe('two-places')
    const after = [10, 20, 30].map((down) => spot(on.x, on.y + down))
    expect(after.map((at) => show(A, B, at, PHONE).verdict)).toEqual(['one-place', 'one-place', 'one-place'])
    expect(after.map((at) => round(show(A, B, at, PHONE).miss))).toEqual(misses)
    // The second press is still within 20 m of the line, so without its condition the figure would pull C back.
    expect(offLine(after[1]!, A, B)).toBeLessThan(20)
  })

  it('has these outcomes over random layouts on a 10 m grid, everything 125 m apart', () => {
    const random = createRandom(3)
    const anywhere = () => spot(random.int(-55, 55) * 10, random.int(-41, 41) * 10)
    const kept = (all: gps.Point[]) => all.every((p, i) => all.every((q, k) => i === k || gps.distance(p, q) >= 125))
    const captions = { 'one-place': 0, close: 0, 'two-places': 0, touch: 0 }
    let lined = 0
    for (let i = 0; i < 40_000; i++) {
      const [a, b, c, phone] = [anywhere(), anywhere(), anywhere(), anywhere()]
      if (!kept([a, b, c, phone])) continue
      const loose = show(a, b, c, phone)
      captions[loose.caption]++
      // "Circle C misses the second one by {miss}": never by nothing.
      if (loose.caption === 'one-place') expect(loose.miss).toBeGreaterThan(0)
      // "About in line with A and B": the second crossing is the phone mirrored in that line.
      if (loose.caption === 'close') expect(offLine(phone, a, b)).toBeLessThan(10.001)
      // "With the satellites in a line": out of line there is only one place.
      if (loose.caption === 'two-places') expect(loose.inLine).toBe(true)

      const onto = gps.ontoLine(c, a, b, Infinity)
      if (!kept([a, b, onto, phone])) continue
      lined++
      const reading = show(a, b, onto, phone)
      expect(reading).toMatchObject({ miss: 0, inLine: true })
      // In line there are always two, unless the phone is on that line as well, or so near it that they are as good as one.
      if (offLine(phone, a, b) > 1) expect(reading.caption).toBe('two-places')
      else expect(reading.away).toBeLessThan(2.01)
    }
    expect(captions['one-place'] + captions.close).toBeGreaterThan(25_000)
    expect(captions.close).toBeGreaterThan(300)
    expect(lined).toBeGreaterThan(15_000)
  })

  it('says the circles only touch when phone and satellites are all in one line', () => {
    const [left, right, between] = [spot(-400, 0), spot(400, 0), spot(200, 0)]
    expect(show(left, right, between, origin)).toMatchObject({ verdict: 'touch', caption: 'touch', away: 0, miss: 0, inLine: true })
    expect(show(left, right, between, spot(0, 10)).verdict).toBe('two-places')
    // Off that line C settles it, although A and B have no second crossing to offer.
    expect(show(left, right, spot(200, 200), origin)).toMatchObject({ verdict: 'one-place', caption: 'close', away: 0, miss: 0 })
  })

  it('has a small error move the phone a long way when they only touch: 1 m on a circle moves its crossing by over 10', () => {
    const random = createRandom(5)
    let crossed = 0
    for (let i = 0; i < 2_000; i++) {
      // Two satellites in one line with the phone, on the same side of it or not.
      const [a, b] = [spot(random.int(125, 900), 0), spot(random.int(125, 900) * (random.int(0, 1) ? 1 : -1), 0)]
      if (gps.distance(a, b) < 125) continue
      for (const error of [-1, 1])
        for (const at of gps.crossings(a, gps.distance(a, origin) + error, b, gps.distance(b, origin))) {
          crossed++
          expect(gps.distance(at, origin)).toBeGreaterThan(10)
        }
    }
    expect(crossed).toBeGreaterThan(1_000)
  })
})

describe('figure 4, Turn time into distance', () => {
  const metres = (error: number) => gps.range(error * gps.NANOSECOND)
  const verdict = (error: number) => {
    const { verdict, count } = gps.tooFar(metres(error))
    return count ? `${verdict} ${count}` : verdict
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
      [0, 'right'], [1, 'ruler'], [2, 'part-car'],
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

import { guessOf, LAST, PUZZLE, SHEETS as CLOCK_SHEETS, STEPS } from '@/content/phone-location/figures/clock-state'
import { toStage } from '@/content/phone-location/figures/shared'
describe("figure 5, Fix the phone's clock", () => {
  const { satellites: SATS, phone: PHONE, ranges: RANGES } = PUZZLE
  const correct = (billionths: number) => gps.readClock(PUZZLE, billionths)
  const excess = (radii: readonly (number | null)[]) => radii.map((radius, i) => radius! - gps.distance(SATS[i]!, PHONE))
  const slider = Array.from({ length: 51 }, (_, i) => i * 20)

  it('starts with each circle 150 m too big, by the same amount to the millimetre at every place of the slider', () => {
    expect(correct(0).state).toBe('too-big')
    expect(excess(RANGES).map(tenth)).toEqual([149.9, 149.9, 149.9])
    for (const n of slider) {
      const { radii, miss } = correct(n)
      for (const other of excess(radii)) expect(abs(other - miss)).toBeLessThan(1e-3)
      expect(miss).toBeCloseTo((500 - n) * 0.299792458, 6)
    }
  })

  it('meets at 500 and at no other of the 51 places', () => {
    for (const n of slider) expect(correct(n).state).toBe(n < 500 ? 'too-big' : n > 500 ? 'too-small' : 'meet')
    // What the readout says at 100, on both sides of the answer, at 600 and at the end.
    expect([100, 480, 520, 600, 1000].map((n) => round(correct(n).miss) + 0)).toEqual([120, 6, -6, -30, -150])
    expect(abs(correct(500).miss)).toBeLessThan(1e-9)
  })

  it('has every two circles crossing from 0 to 640 and not from 660 on', () => {
    // The caption where they meet says that two circles cross at "many settings": at 33 of the 51.
    expect(slider.filter((n) => correct(n).gap === null)).toEqual(slider.filter((n) => n >= 660))
  })

  it('solves in three visible steps, takes off too much first, then grows back', () => {
    const fix = solved(gps.solve(SATS, RANGES, { start: { x: -300, y: 250, bias: 0 } }))
    const steps = gps.stepsInSight(fix)
    expect(steps.map((step) => [tenth(step.x), tenth(step.y), tenth(gps.nanoseconds(step.bias)), tenth(step.moved)])).toEqual([
      [-300, 250, 0, 0],
      [-58.8, 68.2, 605.6, 352.4],
      [46.2, 25.4, 523.8, 116],
      [50, 30, 500.1, 9.3],
    ])
    expect(STEPS).toEqual(steps.map(({ x, y, bias }) => ({ x, y, correction: gps.nanoseconds(bias) })))
    expect(LAST).toBe(3)
    expect(STEPS.map(({ correction }) => round(correction))).toEqual([0, 606, 524, 500])
    // Where the thumb of the slider stands.
    expect(STEPS.map(({ correction }) => round(correction / 20) * 20)).toEqual([0, 600, 520, 500])
    expect(STEPS.map(({ correction }) => correct(correction).state)).toEqual(['too-big', 'too-small', 'too-small', 'meet'])
    expect(STEPS.map(({ correction }) => round(correct(correction).miss) + 0)).toEqual([150, -32, -7, 0])
    steps.forEach((step, i) => {
      correct(STEPS[i]!.correction).radii.forEach((radius, k) => expect(radius).toBeCloseTo(step.radii[k]!, 6))
    })
    // How far the dot is off. After the second step "the guess is almost there".
    expect(STEPS.map((step) => round(gps.distance(step, PHONE)))).toEqual([413, 115, 6, 0])
    for (const residual of fix.residuals) expect(residual).toBeCloseTo(0, 6)
  })

  it('has the caption that is true of the circles by hand, and one for each step of the solver', () => {
    const captions = slider.map((n) => gps.clockCaption(correct(n), n, null, LAST))
    expect(captions).toEqual(slider.map((n) => (n === 0 ? 'start' : n < 500 ? 'too-big' : n === 500 ? 'meet' : 'too-small')))
    const solving = STEPS.map(({ correction }, step) => gps.clockCaption(correct(correction), correction, step, LAST))
    expect(solving).toEqual(['guess', 'first-try', 'next-try', 'solved'])
  })

  it('shows a dot while the phone solves, and by hand only where the circles meet', () => {
    expect(slider.filter((n) => guessOf(null, correct(n)))).toEqual([500])
    expect(guessOf(null, correct(500))).toBe(STEPS[LAST])
    expect(STEPS.map(({ correction }, step) => guessOf(step, correct(correction)))).toEqual(STEPS)
  })

  it('has everything here on the two drawings', () => {
    const on = (sheet: keyof typeof CLOCK_SHEETS) => (at: gps.Point) => {
      const { x, y } = toStage(CLOCK_SHEETS[sheet], at)
      return [round(x), round(y)]
    }
    const all = [...SATS, PHONE]
    expect(all.map(on('narrow'))).toEqual([[180, 350], [33, 95], [327, 95], [190, 163]])
    expect(all.map(on('wide'))).toEqual([[46, 220], [361, 38], [361, 402], [277, 233]])
    expect([CLOCK_SHEETS.narrow, CLOCK_SHEETS.wide].map(({ scale }) => RANGES.map((r) => round(r * scale)))).toEqual([[238, 222, 204], [294, 275, 252]])
    // Wide, no circle ever reaches the names, whose column starts at 640.
    for (const [i, { x }] of SATS.entries()) expect(toStage(CLOCK_SHEETS.wide, { x: x + RANGES[i]!, y: 0 }).x).toBeLessThan(637)
    const ends = SATS.map((sat, i) => {
      const share = RANGES[i]! / gps.distance(sat, PHONE)
      return spot(sat.x + (PHONE.x - sat.x) * share, sat.y + (PHONE.y - sat.y) * share)
    })
    expect(ends.map(on('narrow'))).toEqual([[193, 112], [237, 183], [145, 186]])
    expect(ends.map(on('wide'))).toEqual([[340, 236], [252, 290], [249, 176]])
  })
})

describe('figure 6, Bunch them up', () => {
  const { angles: START } = RING_AT_REST
  const judge = (angles: readonly number[]) => gps.judgeRing(angles, { sigma: NOISE, confidence: CONFIDENCE, seeds: SEEDS })
  const reachOf = (angles: readonly number[]) => judge(angles).oval.radius
  const covered = (angles: readonly number[]) => {
    const { from, to } = gps.ringArc(angles)
    return to - from
  }
  function cloud(angles: readonly number[]) {
    const { oval, readings } = judge(angles)
    const misses = readings.map((at) => gps.distance(at, origin))
    return {
      inside: readings.filter((at) => gps.isInside(oval, origin, at)).length,
      within: misses.filter((miss) => miss <= oval.radius).length,
      farthest: max(...misses),
      count: readings.length,
    }
  }
  const show = (angles: readonly number[]) => {
    const { oval, verdict } = judge(angles)
    const { inside, farthest } = cloud(angles)
    return [round(covered(angles)), ...axes(oval), verdict, tenth(oval.radius / reachOf(START)), inside, round(farthest)]
  }
  /** Every ring order on a grid of gaps. Turning the whole ring only turns the picture, so the first stands still. */
  function* reachable(step: number) {
    for (let a = GAP; a <= 285; a += step) {
      for (let b = GAP; a + b <= 310; b += step) for (let c = GAP; a + b + c <= 335; c += step) yield [0, a, a + b, a + b + c]
    }
  }
  const tightest = [60, 85, 110, 135]

  it('has these readouts in the rest state, on the way, and in the tightest bunch', () => {
    // Degrees covered, long and short half axis, grade, times the rest state, specks inside the oval, farthest speck.
    expect([START, [315, 340, 405, 495], [0, 25, 50, 135], [40, 65, 90, 135], tightest].map(show)).toEqual([
      [270, 8.7, 8.7, 'tight', 1, 19, 10],
      [180, 14.9, 7.6, 'tight', 1.7, 18, 17],
      [135, 26.2, 8.6, 'loose', 3, 18, 31],
      [95, 42.3, 11.1, 'loose', 4.9, 18, 49],
      [75, 66.9, 13.4, 'poor', 7.7, 19, 72],
    ])
  })

  it('goes from 9 m to 67 m, more than 7 times, by the readouts and by the exact values', () => {
    const [rest, bunched] = [reachOf(START), reachOf(tightest)]
    expect([round(rest), round(bunched)]).toEqual([9, 67])
    expect(gps.growth(bunched, rest)).toEqual({ times: 7, isMore: true })
    expect(Math.floor(bunched / rest)).toBe(7)
    // The library's own "times worse" divides the dilutions instead.
    expect(tenth(judge(tightest).oval.dilution!.horizontal / gps.bestDilution(4))).toBe(5.6)
  })

  it('reaches the tightest bunch in the end-to-end test: nine presses of 20 degrees and eight of 2', () => {
    let state = RING_AT_REST
    for (const by of [...Array<number>(9).fill(20), ...Array<number>(8).fill(2)])
      state = turnOn(state, { type: 'turn', satellite: 0, to: state.angles[0]! + by })
    expect(state).toEqual({ angles: [421, 446, 471, 496], moved: true })
    expect(show(state.angles)).toEqual([75, 66.9, 13.4, 'poor', 7.7, 19, 72])
    expect(state.angles.map(gps.hourOf)).toEqual([5, 6, 7, 8])
  })

  it('has turned loose after seven presses of 20 degrees: 130 degrees covered and exactly 3 times 9 m', () => {
    let state = RING_AT_REST
    for (let press = 1; press <= 7; press++) state = turnOn(state, { type: 'turn', satellite: 0, to: state.angles[0]! + 20 })
    expect([round(covered(state.angles)), round(reachOf(state.angles)), judge(state.angles).verdict]).toEqual([130, 27, 'loose'])
    expect(gps.growth(reachOf(state.angles), reachOf(START))).toEqual({ times: 3, isMore: false })
  })

  it('has an oval in every reachable layout, never past 67 m, with never under 75 degrees covered (5 degree grid)', () => {
    let layouts = 0
    let [widest, narrowest, evenest, fattest] = [0, 360, 360, 0]
    for (const angles of reachable(5)) {
      layouts++
      const { oval } = gps.judgeRing(angles, { sigma: NOISE, confidence: CONFIDENCE, seeds: [] })
      const fan = covered(angles)
      widest = max(widest, oval.radius)
      fattest = max(fattest, oval.semiMinor)
      narrowest = min(narrowest, fan)
      if (gps.growth(oval.radius, 9).times === 1) evenest = min(evenest, fan)
    }
    expect([layouts, tenth(widest), round(narrowest)]).toEqual([26_235, 66.9, 75])
    // The largest oval ends 13 and 14 units short of the arc over the directions covered.
    expect(Object.values(RINGS).map(({ arc, scale }) => round(arc - widest * scale))).toEqual([13, 14])
    // Across, it stays under the 48 units at which the balloon of the true place stands.
    expect(tenth(fattest)).toBeLessThan(15)
    // The caption for a ratio under 1.5 covers layouts with all four satellites in 175 degrees, not "most sides".
    expect(round(evenest)).toBe(175)
  })

  it('keeps 18 to 20 of the readings inside the oval, and none past 72 m, in every reachable layout (10 degree grid)', () => {
    const clouds = [...reachable(10)].map(cloud)
    expect(clouds).toHaveLength(3654)
    expect(countBy(clouds.map(({ count }) => count))).toEqual({ 20: 3654 })
    expect(Object.keys(countBy(clouds.map(({ inside }) => inside)))).toEqual(['18', '19', '20'])
    expect(min(...clouds.map(({ within }) => within))).toBe(18)
    expect(round(max(...clouds.map(({ farthest }) => farthest)))).toBe(72)
    // Turning the ring turns the readings with it.
    expect(cloud([100, 125, 150, 175]).farthest).toBeCloseTo(cloud(tightest).farthest, 6)
  })

  it('says "twice" and "3 times" where the readouts are exactly that, and "more than" everywhere else', () => {
    const layouts = [[0, 25, 56, 201], [0, 25, 50, 131], [0, 25, 50, 105], [0, 25, 52, 321], [0, 25, 50, 83], [0, 25, 50, 77]]
    expect(layouts.map((angles) => round(reachOf(angles)))).toEqual([18, 27, 36, 45, 54, 63])
    expect(layouts.map((angles) => gps.growth(reachOf(angles), reachOf(START)))).toEqual([2, 3, 4, 5, 6, 7].map((times) => ({ times, isMore: false })))
    // True of the exact values too, for every readout there is.
    for (let shown = 14; shown <= 67; shown++) expect((shown - 0.5) / reachOf(START)).toBeGreaterThan(gps.growth(shown, 9).times)
  })

  it('has one caption at rest, one while the oval stays under 14 m and one from there on', () => {
    const caption = (angles: readonly number[], moved: boolean) => gps.ringCaption(gps.growth(reachOf(angles), reachOf(START)), moved)
    expect(caption(START, false)).toBe('start')
    expect(caption(START, true)).toBe('spread')
    expect(caption([247, 315, 405, 495], true)).toBe('spread')
    expect(caption([315, 340, 405, 495], true)).toBe('stretched')
    expect(gps.growth(13.4, 9).times).toBe(1)
    expect(gps.growth(13.6, 9)).toEqual({ times: 1.5, isMore: true })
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
