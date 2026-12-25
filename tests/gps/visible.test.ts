import { describe, expect, it } from 'vitest'
import { createRandom } from '@/lib/random'
import * as gps from '@/lib/gps'

const phone = { x: 0, y: 0 }
const building = { x: 40, y: -10, width: 20, height: 60 }

describe('blocking', () => {
  it.each([
    ['straight through', 100, 0, true],
    ['inside from x = 40 to 50', 100, 100, true],
    ['stops short of the building', 30, 0, false],
    ['passes over the top', 100, 200, false],
    ['is on the other side', -100, 0, false],
    ['runs parallel to the walls, outside', 0, 100, false],
    ['touches the corner only', 100, -25, false],
    ['crosses the wall line beyond the building', 100, -40, false],
  ])('%s', (_, x, y, blocked) => {
    const satellite = { x, y }
    expect(gps.visible(satellite, phone, [building]).state).toBe(blocked ? 'blocked' : 'direct')
    // The answer cannot depend on which end is the phone.
    expect(gps.visible(phone, satellite, [building]).state).toBe(blocked ? 'blocked' : 'direct')
  })

  it('lets a signal run along a wall, on every side', () => {
    const { x, y, width, height } = building
    for (const [from, to] of [
      [{ x, y: y - 50 }, { x, y: y + height + 50 }],
      [{ x: x + width, y: y - 50 }, { x: x + width, y: y + height + 50 }],
      [{ x: x - 50, y }, { x: x + width + 50, y }],
      [{ x: x - 50, y: y + height }, { x: x + width + 50, y: y + height }],
    ] as const) {
      expect(gps.visible(from, to, [building]).state).toBe('direct')
      expect(gps.visible(to, from, [building]).state).toBe('direct')
    }
  })

  it('agrees with checking a thousand points along the line', () => {
    const random = createRandom(5)
    for (let i = 0; i < 2000; i++) {
      const a = { x: random.float(-100, 100), y: random.float(-100, 100) }
      const b = { x: random.float(-100, 100), y: random.float(-100, 100) }
      const sampled = Array.from({ length: 1001 }, (_, k) => k / 1000).some((t) =>
        gps.isIndoors({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) }, [building]),
      )
      // Sampling can miss a clipped corner, so it can only ever find fewer.
      if (sampled) expect(gps.visible(a, b, [building]).state).toBe('blocked')
      else if (gps.visible(a, b, [building]).state === 'blocked') {
        const [, hit] = gps.visible(a, b, [building]).path
        const inside = gps.visible(b, a, [building]).path[1]!
        expect(gps.distance(hit!, inside)).toBeLessThan(0.3)
      }
    }
  })

  it('draws a blocked signal as far as the first building it meets', () => {
    const nearer = { x: 10, y: -5, width: 10, height: 10 }
    const seen = gps.visible({ x: 100, y: 0 }, phone, [nearer, building])
    expect(seen).toEqual({
      state: 'blocked',
      extra: 0,
      path: [{ x: 100, y: 0 }, { x: 60, y: 0 }],
      blockedBy: 1,
      reflectedBy: null,
    })
  })

  it('lets nothing through to a phone inside a building, even with reflections on', () => {
    const inside = { x: 50, y: 0 }
    const other = { x: 100, y: -200, width: 20, height: 400 }
    expect(gps.isIndoors(inside, [building])).toBe(true)
    expect(gps.isIndoors(phone, [building])).toBe(false)
    expect(gps.isIndoors({ x: 40, y: 0 }, [building])).toBe(false)
    for (let degrees = 0; degrees < 360; degrees += 5) {
      const angle = (degrees * Math.PI) / 180
      const satellite = { x: 50 + 300 * Math.cos(angle), y: 300 * Math.sin(angle) }
      expect(gps.visible(satellite, inside, [building, other], { reflections: true }).state).toBe('blocked')
    }
  })

  it('sees everything when there are no buildings', () => {
    expect(gps.visible({ x: 500, y: 500 }, phone, [], { reflections: true }).state).toBe('direct')
  })
})

describe('reflections', () => {
  // The hand case: phone (0, 0), wall on x = 60, satellite (-300, 400). A small block hides the straight path.
  const satellite = { x: -300, y: 400 }
  const block = { x: -40, y: 25, width: 20, height: 30 }
  const wall = { x: 60, y: -50, width: 30, height: 200 }

  it('matches the hand-worked bounce: 580 m instead of 500, off the wall at y = 400 / 7', () => {
    const seen = gps.visible(satellite, phone, [block, wall], { reflections: true })
    expect(seen.state).toBe('reflected')
    expect(seen.extra).toBeCloseTo(80, 9)
    expect(gps.nanoseconds(seen.extra)).toBeCloseTo(266.85, 2)
    expect(seen.path[1]!.x).toBe(60)
    expect(seen.path[1]!.y).toBeCloseTo(400 / 7, 9)
    expect(gps.distance(satellite, seen.path[1]!)).toBeCloseTo(497.142857, 6)
    expect(gps.distance(seen.path[1]!, phone)).toBeCloseTo(82.857143, 6)
    expect(seen).toMatchObject({ blockedBy: 0, reflectedBy: 1 })
  })

  it('works the same for a wall lying the other way', () => {
    const turn = (b: gps.Building) => ({ x: b.y, y: b.x, width: b.height, height: b.width })
    const seen = gps.visible({ x: 400, y: -300 }, phone, [turn(block), turn(wall)], { reflections: true })
    expect(seen.extra).toBeCloseTo(80, 9)
    expect(seen.path[1]).toEqual({ x: expect.closeTo(400 / 7, 9), y: 60 })
  })

  it('drops the signal when reflections are off', () => {
    expect(gps.visible(satellite, phone, [block, wall]).state).toBe('blocked')
  })

  it('prefers a clear straight path to any bounce', () => {
    expect(gps.visible(satellite, phone, [wall], { reflections: true })).toMatchObject({ state: 'direct', extra: 0 })
  })

  it('needs the bounce point to be on the wall', () => {
    const tooShort = { ...wall, height: 100 } // ends at y = 50, below 57.14
    expect(gps.visible(satellite, phone, [block, tooShort], { reflections: true }).state).toBe('blocked')
  })

  it('needs both legs clear', () => {
    const before = { x: 0, y: 110, width: 10, height: 10 } // across the leg from the satellite to the wall
    const after = { x: 20, y: 25, width: 10, height: 10 } // across the leg from the wall to the phone
    for (const inTheWay of [before, after]) {
      expect(gps.visible(satellite, phone, [wall, inTheWay]).state).toBe('direct')
      expect(gps.visible(satellite, phone, [block, wall, inTheWay], { reflections: true }).state).toBe('blocked')
    }
  })

  it('takes the shortest of several bounces', () => {
    const nearer = { x: 30, y: -50, width: 5, height: 200 }
    const seen = gps.visible(satellite, phone, [block, wall, nearer], { reflections: true })
    expect(seen.reflectedBy).toBe(2)
    expect(seen.extra).toBeCloseTo(Math.hypot(360, 400) - 500, 9)
    // Whichever wall comes first in the list. The farther one stands clear of the nearer one's shadow.
    const lower = { x: -400, y: -60, width: 800, height: 10 }
    const bounces = [wall, lower].map((it) => gps.visible(satellite, phone, [block, it], { reflections: true }).extra)
    expect(Math.min(...bounces)).toBeGreaterThan(0)
    for (const order of [[block, wall, lower], [block, lower, wall]]) {
      expect(gps.visible(satellite, phone, order, { reflections: true }).extra).toBe(Math.min(...bounces))
    }
  })

  it('never arrives early, and never later than twice the distance to the wall', () => {
    const random = createRandom(11)
    let bounced = 0
    for (let i = 0; i < 20_000; i++) {
      const from = { x: random.float(-1000, 59), y: random.float(-1000, 1000) }
      const at = { x: random.float(-200, 59), y: random.float(-200, 200) }
      const long = { x: 60, y: -5000, width: 10, height: 10_000 }
      const middle = { x: (from.x + at.x) / 2 - 0.5, y: (from.y + at.y) / 2 - 0.5, width: 1, height: 1 }
      const seen = gps.visible(from, at, [middle, long], { reflections: true })
      if (seen.state !== 'reflected') continue
      bounced++
      expect(seen.extra).toBeGreaterThanOrEqual(0)
      if (seen.reflectedBy === 1) expect(seen.extra).toBeLessThanOrEqual(2 * (60 - at.x) + 1e-9)
    }
    expect(bounced).toBeGreaterThan(10_000)
  })
})
