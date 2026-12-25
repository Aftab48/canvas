import { describe, expect, test } from 'vitest'
import { frontPath, frontPolygon } from '@/kit/front'
import { wayFrom } from '@/kit/geometry'

type Pair = readonly [number, number]

/** Whether a point is inside a polygon, by counting the sides to its right. */
const contains = (corners: readonly Pair[], [x, y]: Pair) =>
  corners.reduce((inside, [ax, ay], i) => {
    const [bx, by] = corners.at(i - 1)!
    return ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !inside : inside
  }, false)

const cornersOf = (polygon: string): Pair[] =>
  polygon
    .slice('polygon('.length, -1)
    .split(',')
    .map((pair) => pair.split(' ').map(parseFloat) as unknown as Pair)

describe('the front as a polygon', () => {
  const sheet = { width: 480, height: 412 }
  const all: Pair[] = [0.5, 60, 240, 411.5].flatMap((y) => [0.5, 100, 333, 479.5].map((x) => [x, y] as const))

  test('covers nothing before it starts and everything once it is through, and the rest the other way round', () => {
    for (const [share, ahead, covered] of [[0, false, false], [1, false, true], [0, true, true], [1, true, false]] as const) {
      const corners = cornersOf(frontPolygon(sheet, share, ahead))
      expect(all.map((point) => contains(corners, point)), `${share} ${ahead}`).toEqual(all.map(() => covered))
    }
  })

  test('has as many corners at both ends, or it could not move', () => {
    expect(cornersOf(frontPolygon(sheet, 0)).length).toBe(cornersOf(frontPolygon(sheet, 1, true)).length)
  })

  test('is one front for a box that stands off the corner of the sheet', () => {
    const [whole, part] = [cornersOf(frontPolygon(sheet, 1)), cornersOf(frontPolygon(sheet, 1, false, 20, 30))]
    expect(part).toHaveLength(whole.length)
    part.forEach(([x, y], i) => {
      expect(x + 20).toBeCloseTo(whole[i]![0], 0)
      expect(y + 30).toBeCloseTo(whole[i]![1], 0)
    })
  })
})

test('the front on a stage starts with its teeth over the first corner and ends behind the last', () => {
  const { from, to, d } = frontPath(880, 420)
  // Along the diagonal, the far corner is (880 + 420) / sqrt(2) = 919 from the near one, and a tooth is 150 long.
  expect([from, to]).toEqual([-90, 920])
  expect(d).toMatch(/^M-\d+ -\d+V0(?:l4 150l4 -150)+V-\d+z$/)
})

describe('the way a handle can go', () => {
  test('is to the next stop, and back from the last one', () => {
    const stops = [{ x: 0, y: 0 }, { x: 30, y: 40 }]
    expect(wayFrom({ kind: 'stops', stops }, stops[0]!)).toEqual({ x: 0.6, y: 0.8 })
    expect(wayFrom({ kind: 'stops', stops }, stops[1]!)).toEqual({ x: -0.6, y: -0.8 })
  })

  test('is towards the end of its line that is further off', () => {
    expect(wayFrom({ kind: 'line', axis: 'y', step: 1, from: 300, to: 0 }, { x: 5, y: 100 })).toEqual({ x: 0, y: 1 })
  })

  test('is towards the middle of its field, and to the right if it stands there', () => {
    const move = { kind: 'free', step: 1, bounds: { x: [0, 100], y: [0, 100] } } as const
    expect(wayFrom(move, { x: 100, y: 50 })).toEqual({ x: -1, y: 0 })
    expect(wayFrom(move, { x: 50, y: 50 })).toEqual({ x: 1, y: 0 })
  })
})
