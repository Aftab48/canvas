import { describe, expect, it } from 'vitest'
import { LENS_MAP, partyTapped, routeUnder } from '@/content/upi-payment/figures/lens-places'
import { lensStops, routeOf } from '@/content/upi-payment/figures/places'
import { layoutOf } from '@/kit/geometry'
import { ACTORS, HOPS, pinHops } from '@/lib/upi'

describe.each(['narrow', 'wide'] as const)('the lens on its map, %s', (name) => {
  const places = LENS_MAP[name]
  const stops = lensStops(places)
  const tap = (x: number, y: number) => partyTapped(places, layoutOf(name, 408), { x, y })

  it('goes to the party whose picture, number or name is tapped, down to the foot of the phone', () => {
    expect(stops.map(({ x, y }) => tap(x, y))).toEqual(ACTORS)
    expect(ACTORS.map((actor) => tap(places.parties[actor].x, places.parties[actor].y))).toEqual(ACTORS)
    expect(places.names.map(({ at }) => tap(at.x, at.y))).toEqual(ACTORS)
    const { app } = places.parties
    for (const x of [-27, 27]) expect(tap(app.x + x * places.scale, app.y + 55 * places.scale)).toBe('app')
  })

  it('stays where it is for a tap on the shop or on the empty sheet', () => {
    const { speaker, shop, parties } = places
    for (const x of [-16, 0, 16]) expect(tap(speaker.x + x * places.scale, speaker.y)).toBeNull()
    expect(tap(shop.x, shop.y)).toBeNull()
    expect(tap(parties.switch.x, parties.yourBank.y + 30)).toBeNull()
  })

  it('ends an arrow at its outer ring when it stands on the receiver, and leaves the others alone', () => {
    for (const hop of pinHops().map((id) => HOPS[id]))
      for (const [i, on] of ACTORS.entries()) {
        const [from, to] = routeUnder(places, hop, on)
        const [begins, ends] = routeOf(places, hop)
        expect(from).toEqual(begins)
        if (on === hop.to) {
          expect(Math.hypot(to.x - stops[i]!.x, to.y - stops[i]!.y)).toBeCloseTo(places.lens.outer, 0)
          // On the same line, and short of the party.
          expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(Math.hypot(ends.x - from.x, ends.y - from.y))
        } else expect(to).toEqual(ends)
      }
  })
})
