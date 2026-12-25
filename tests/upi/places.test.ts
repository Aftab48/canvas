import { describe, expect, it } from 'vitest'
import { lensStops, LINES, lineOf, partyAt, partyPlaces, routeOf } from '@/content/upi-payment/figures/places'
import { ACTORS, HOPS, type HopId } from '@/lib/upi'

const maps = partyPlaces(32)

describe.each(['narrow', 'wide'] as const)('the party map, %s', (name) => {
  const map = maps[name]

  it('draws every hop there is from its sender to its receiver', () => {
    for (const id of Object.keys(HOPS) as HopId[]) {
      const { from, to } = HOPS[id]
      const [start, end] = routeOf(map, { from, to })
      const [back] = routeOf(map, { from: to, to: from })
      expect(back, id).toEqual(end)
      // Each end is nearer to its own party than to the one at the other end.
      const near = (point: { x: number; y: number }, actor: typeof from) =>
        Math.hypot(point.x - map.parties[actor].x, point.y - map.parties[actor].y)
      expect(near(start, from), id).toBeLessThan(near(start, to))
      expect(near(end, to), id).toBeLessThan(near(end, from))
    }
    expect(new Set(Object.values(HOPS).map(lineOf))).toEqual(new Set(LINES))
  })

  it('finds the party under a tap, and nobody under a tap beside them', () => {
    expect(lensStops(map).map((point) => partyAt(map, point))).toEqual(ACTORS)
    expect(partyAt(map, { x: map.parties.switch.x, y: map.yourChangePaise.y + 20 })).toBeNull()
  })
})

it('moves the narrow map down and leaves the wide one where it is', () => {
  const [low, high] = [partyPlaces(32), partyPlaces(8)]
  expect(low.narrow.parties.switch.y - high.narrow.parties.switch.y).toBe(24)
  expect([low.narrow.says, low.wide]).toEqual([high.narrow.says, high.wide])
})
