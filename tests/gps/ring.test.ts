import { describe, expect, it } from 'vitest'
import { aroundAt, directionOf, GAP, reduce, RINGS, SEEDS, START } from '@/content/phone-location/figures/bunch-state'
import { placesOn } from '@/content/phone-location/figures/ring-places'
import * as gps from '@/lib/gps'
import { createRandom } from '@/lib/random'

const origin = { x: 0, y: 0 }
const judge = (angles: readonly number[]) => gps.judgeRing(angles, { sigma: 5, confidence: 0.95, seeds: [1, 2, 3] })
const random = createRandom(6)
const next = () => random.float()
/** Four satellites in ring order that keep their distance, in a part of the ring, turned any way round. */
const anywhere = () => {
  const spare = (360 - 4 * GAP) * next()
  const [a, b, c] = [next(), next(), next()].sort((x, y) => x - y).map((share) => share * spare) as [number, number, number]
  const first = next() * 720 - 360
  return [first, first + GAP + a, first + 2 * GAP + b, first + 3 * GAP + c]
}

describe('the hour of a direction', () => {
  it('goes up between two hours, where four satellites evenly round the ring stand', () => {
    expect(START.angles.map(gps.hourOf)).toEqual([11, 2, 5, 8])
  })

  it('is what `oclock` says everywhere else, on any turn', () => {
    for (let angle = -719.5; angle < 720; angle += 1) {
      if ((((angle % 30) + 30) % 30) === 15) continue
      expect(gps.hourOf(angle), `${angle}`).toBe(gps.oclock(origin, gps.towards(angle, 100)))
    }
  })
})

describe('the part of the ring that satellites cover', () => {
  it('runs clockwise from A to D at rest, with the space between B and C in its middle', () => {
    const { from, to, spaces } = gps.ringArc(START.angles)
    expect([from, to]).toEqual([225, 495])
    expect(spaces[0]).toBe(360)
    expect([...spaces].sort()).toEqual([270, 360, 450])
  })

  it('starts after the widest gap and lists the spaces inside from wide to narrow', () => {
    expect(gps.ringArc([0, 25, 160, 190])).toEqual({ from: 0, to: 190, spaces: [92.5, 175, 12.5] })
    // Uncovered between B and C, so it starts at C and goes by way of D and A to B.
    expect(gps.ringArc([0, 30, 250, 300])).toEqual({ from: 250, to: 390, spaces: [330, 275, 375] })
  })

  it('takes the middle space of three equal ones, even where a sine has made them differ in the last digit', () => {
    expect(gps.ringArc([61, 86.00000000000001, 111, 136.00000000000003]).spaces[0]).toBeCloseTo(98.5, 6)
  })

  it('is as wide as the fan, and holds every satellite, for 2,000 random rings', () => {
    for (let i = 0; i < 2000; i++) {
      const angles = anywhere()
      const { from, to, spaces } = gps.ringArc(angles)
      expect(to - from).toBeCloseTo(gps.fan(angles.map((angle) => gps.towards(angle, 1000)), origin), 6)
      for (const angle of angles) expect([0, 360, 720, -360].some((turn) => angle + turn > from - 1e-6 && angle + turn < to + 1e-6)).toBe(true)
      expect(spaces).toHaveLength(3)
      for (const middle of spaces) expect(middle > from && middle < to).toBe(true)
    }
  })
})

describe('a reading of the ring', () => {
  it('has the verdict and the oval of the layout, one place for each seed, and no regard for how the ring is turned', () => {
    const { verdict, oval, readings } = judge([0, 25, 50, 135])
    expect(verdict).toBe('loose')
    expect(readings).toHaveLength(3)
    const turned = judge([70, 95, 120, 205])
    expect(turned.oval.radius).toBeCloseTo(oval.radius, 6)
    expect(turned.readings.map((at) => gps.distance(at, origin))).toEqual(readings.map((at) => expect.closeTo(gps.distance(at, origin), 5)))
  })

  it('throws for satellites that a ring with room between them can never have', () => {
    expect(() => judge([0, 0, 0, 0])).toThrow()
  })
})

describe('the state of figure 6', () => {
  it('pushes the next satellites along, and Reset brings back the very same state', () => {
    const turned = reduce(START, { type: 'turn', satellite: 0, to: 300 })
    expect(turned).toEqual({ angles: [300, 325, 405, 495], moved: true })
    expect(reduce(turned, { type: 'reset' })).toBe(START)
  })

  it('takes a direction from a point of either drawing, and none on top of the phone', () => {
    for (const ring of Object.values(RINGS)) {
      expect(directionOf(ring, aroundAt(ring, 60, 30))).toBeCloseTo(60, 9)
      expect(directionOf(ring, aroundAt(ring, 60, 7))).toBeNull()
    }
  })
})

describe('where the parts of figure 6 stand', () => {
  it('draws the circle at rest level, and any oval at its own angle', () => {
    const turnOf = (angles: readonly number[]) => {
      const reading = judge(angles)
      return [placesOn({ name: 'narrow', px: 1 }, reading, gps.ringArc(angles)).turn, reading.oval.angle] as const
    }
    expect(turnOf(START.angles)[0]).toBe(0)
    const [turn, angle] = turnOf([227, 315, 405, 495])
    expect(turn).toBe(angle)
    expect(turn).not.toBe(0)
  })

  it('keeps the values off the readings, the balloons and each other, inside the ring, for 2,000 random rings on each drawing', () => {
    for (let i = 0; i < 2000; i++) {
      const angles = anywhere()
      const reading = gps.judgeRing(angles, { sigma: 5, confidence: 0.95, seeds: SEEDS })
      for (const layout of [{ name: 'narrow', px: 1 }, { name: 'wide', px: 620 / 880 }] as const) {
        const { reachValue, degrees, specks, balloons, reach } = placesOn(layout, reading, gps.ringArc(angles))
        const ring = RINGS[layout.name]
        /** Half sizes in CSS pixels: 17 by 8 for a value with the paper behind it, 9 for a balloon. A reading keeps 8 more to its sides. */
        const isApart = (a: gps.Point, b: gps.Point, across: number, down: number) =>
          Math.abs(a.x - b.x) * layout.px >= across || Math.abs(a.y - b.y) * layout.px >= down
        const seen = `${layout.name}, ${angles}`
        expect(specks, seen).toHaveLength(20)
        expect(specks.every((speck) => isApart(speck, reachValue, 25, 8)), seen).toBe(true)
        expect(balloons.every((balloon) => isApart(balloon, reachValue, 26, 17)), seen).toBe(true)
        expect(isApart(degrees, reachValue, 34, 16), seen).toBe(true)
        expect(isApart(degrees, aroundAt(ring, 180 + Math.atan2(reach.to.y - ring.y, reach.to.x - ring.x) * (180 / Math.PI), reading.oval.radius * ring.scale), 17, 8), seen).toBe(true)
        expect(gps.distance(reachValue, ring) + 8 / layout.px, seen).toBeLessThan(ring.radius - 6)
      }
    }
  })
})
