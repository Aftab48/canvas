import { describe, expect, it } from 'vitest'
import { beside, lineOf, meets } from '@/content/phone-location/figures/phone-map'
import { distance, type Ellipse, type Point } from '@/lib/gps'
import { createRandom } from '@/lib/random'

/** An oval on the screen of figure 1's phone, in drawing units from its middle. */
const ovalAt = (centre: Point, semiMajor: number, semiMinor: number, angle: number) =>
  lineOf({ semiMajor, semiMinor, angle } as Ellipse, centre)
const TRIANGLE = { x: 0, y: 0 }

describe('the leader of the oval on the wide drawing', () => {
  it('runs level to the side of the oval that faces the names', () => {
    const dot = { x: 7, y: -10 }
    const end = meets(ovalAt(dot, 33, 22, 3), 2, [dot, TRIANGLE])!
    expect(end.y).toBe(2)
    expect(end.x).toBeGreaterThan(30)
  })

  it('goes to another part of the line when it would run through the dot and the triangle to the far side', () => {
    // A long flat oval whose near end lies past the edge of the screen, 56 units from the middle.
    const dot = { x: 27, y: 5 }
    const end = meets(ovalAt(dot, 60, 14, -8), 2, [dot, TRIANGLE])!
    expect(end.x).toBeGreaterThan(dot.x)
    expect(end.y).not.toBe(2)
  })

  it('finds the near end of a very long oval, whose middle is off the screen', () => {
    // Its lower line passes under the triangle, 6 units below the height of the name.
    const end = meets(ovalAt({ x: -90, y: -22 }, 420, 30, 0), 2, [{ x: -51, y: -1 }, TRIANGLE])!
    expect(end.x).toBeGreaterThan(12)
    expect(Math.abs(end.y - 7)).toBeLessThan(2)
  })

  it('has nowhere to go when the whole line is off the screen', () => {
    expect(meets(ovalAt({ x: 900, y: 0 }, 100, 40, 0), 2, [TRIANGLE])).toBeNull()
  })
})

describe('the balloons on the narrow drawing', () => {
  it('stand clear of each other, of the dot and of the triangle, in 500 random layouts', () => {
    const random = createRandom(3)
    for (let i = 0; i < 500; i++) {
      const dot = { x: random.float(-50, 50), y: random.float(-110, 110) }
      const outline = ovalAt(dot, random.float(25, 250), random.float(20, 45), random.float(-90, 90)).filter(
        ({ x, y }) => Math.abs(x) < 56 && Math.abs(y) < 118,
      )
      const placed = beside(dot, dot, outline)
      expect(placed.slice(0, 2).map(({ n }) => n)).toEqual([1, 3])
      for (const [k, { balloon }] of placed.entries()) {
        for (const part of [dot, TRIANGLE]) expect(distance(balloon, part)).toBeGreaterThan(20)
        for (const other of placed.slice(k + 1)) expect(distance(balloon, other.balloon)).toBeGreaterThan(28)
      }
    }
  })
})
