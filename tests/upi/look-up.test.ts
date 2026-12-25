import { describe, expect, it } from 'vitest'
import { LENS_MAP, partyTapped, routeUnder } from '@/content/upi-payment/figures/lens-places'
import { lensStops, routeOf } from '@/content/upi-payment/figures/places'
import { layoutOf } from '@/kit/geometry'
import { ACTORS, lookUp, lookUpCaption, SAMPLE_PAYMENT, visibility, type Actor } from '@/lib/upi'
import { upiPaymentFigure3 as words } from '@/strings/en'

const row = (actor: Actor) => lookUp(SAMPLE_PAYMENT, actor).rows

describe('the lens of figure 3', () => {
  it('makes the point of the figure until it has moved, and after that speaks of the party under it', () => {
    expect(ACTORS.map((actor) => lookUpCaption(actor, false))).toEqual(ACTORS.map(() => 'start'))
    expect(ACTORS.map((actor) => lookUpCaption(actor, true))).toEqual(ACTORS)
    expect(Object.keys(words.caption('₹180')).sort()).toEqual(['start', ...ACTORS].sort())
  })

  it('shows the text of a row only where the party can read it', () => {
    for (const actor of ACTORS) for (const { access, text } of row(actor)) expect(Boolean(text), actor).toBe(access === 'reads')
  })

  it('gives each party a verdict that its card bears out', () => {
    const { verdict, card } = words
    // As a verdict, "Not documented" is for the one party whose whole card says so.
    expect(ACTORS.filter((actor) => verdict[actor] === card.says.unconfirmed())).toEqual(['yourBank'])
    expect(ACTORS.filter((actor) => row(actor).every(({ access }) => access === 'unconfirmed'))).toEqual(['yourBank'])
    expect(visibility('app').shopAccount).toMatchObject({ access: 'unconfirmed', note: 'notNeeded' })
    expect(visibility('switch').shopAccount).toMatchObject({ access: 'reads', since: 'accountReply' })
    // Whoever turns the address into an account has both and was told neither.
    const knows = (actor: Actor) => row(actor).every(({ access }) => access === 'reads') && !lookUp(SAMPLE_PAYMENT, actor).toldBy
    expect(ACTORS.filter(knows)).toEqual(['shopApp'])
  })
})

describe.each(['narrow', 'wide'] as const)('the lens on its map, %s', (name) => {
  const places = LENS_MAP[name]
  const stops = lensStops(places)

  it('ends the way a party was told at the edge of the lens over it, and otherwise at the party', () => {
    for (const [i, actor] of ACTORS.entries()) {
      const { toldBy } = lookUp(SAMPLE_PAYMENT, actor)
      if (!toldBy) continue
      const [from, end] = routeUnder(places, toldBy, actor)
      const [start, full] = routeOf(places, toldBy)
      expect(from).toEqual(start)
      if (toldBy.to === actor) expect(Math.hypot(end.x - stops[i]!.x, end.y - stops[i]!.y), actor).toBeCloseTo(places.lens.outer)
      else expect(end, actor).toEqual(full)
    }
  })

  const tap = (x: number, y: number) => partyTapped(places, layoutOf(name, 424), { x, y })

  it('goes to the party whose picture, number or name is tapped, down to the foot of the phone', () => {
    expect(stops.map(({ x, y }) => tap(x, y))).toEqual(ACTORS)
    expect(ACTORS.map((actor) => tap(places.parties[actor].x, places.parties[actor].y))).toEqual(ACTORS)
    expect(places.names.map(({ at }) => tap(at.x, at.y))).toEqual(ACTORS)
    const { app } = places.parties
    for (const x of [-27, 27]) expect(tap(app.x + x * places.scale, app.y + 55 * places.scale)).toBe('app')
  })

  it('stays where it is for a tap on the shop or on the empty sheet', () => {
    const { speaker, shop } = places
    for (const x of [-16, 0, 16]) expect(tap(speaker.x + x * places.scale, speaker.y)).toBeNull()
    expect(tap(shop.x, shop.y)).toBeNull()
    expect(tap(places.parties.switch.x, places.parties.yourBank.y)).toBeNull()
  })
})
