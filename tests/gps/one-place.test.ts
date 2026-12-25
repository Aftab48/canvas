import { describe, expect, it } from 'vitest'
import { GROUND, moveOn, PHONE, reduce, SHEETS, START, type Slots, type State } from '@/content/phone-location/figures/circles-state'
import { toStage, toWorld } from '@/content/phone-location/figures/shared'
import { constrain, keyTarget } from '@/kit/geometry'
import * as gps from '@/lib/gps'
import { createRandom } from '@/lib/random'

const spot = (x: number, y: number): gps.Point => ({ x, y })
/** Where the labels stand, which has no say in where anything else does. */
const slots: Slots = { rows: 0, values: [], balloons: [], letters: [] }
const move = (state: State, index: number, x: number, y: number, byKey = false) =>
  reduce(state, { type: 'move', index, to: spot(x, y), byKey, slots })
const near = (at: gps.Point, x: number, y: number) => {
  expect(at.x).toBeCloseTo(x, 6)
  expect(at.y).toBeCloseTo(y, 6)
}
const offLine = (point: gps.Point, a: gps.Point, b: gps.Point) => gps.distance(point, gps.ontoLine(point, a, b, Infinity))
const read = ({ places: [a, b, c, phone] }: State) => gps.judgeCrossings([a, b, c], phone)

describe('the caption of figure 3', () => {
  it('is the verdict, or "close" where the one place that fits is one of two within 20 m', () => {
    const caption = (verdict: gps.CrossingsReading['verdict'], away: number) => gps.crossingsCaption({ verdict, away })
    expect([caption('one-place', 415), caption('one-place', 20), caption('one-place', 19.9)]).toEqual(['one-place', 'one-place', 'close'])
    expect([caption('two-places', 5), caption('touch', 0)]).toEqual(['two-places', 'touch'])
  })
})

describe('the state of figure 3', () => {
  const [A, B] = START.places

  it('starts where tests/gps/essay.test.ts has its numbers from, and comes back from Reset as the very same state', () => {
    expect(START.places).toEqual([spot(-430, -60), spot(420, -120), spot(40, 400), spot(-30, 120)])
    expect(START.front).toBeNull()
    expect(reduce(move(START, 0, 0, 0), { type: 'reset' })).toBe(START)
  })

  it('moves one thing, puts it in front, and is the same state when nothing has moved', () => {
    const moved = move(START, 1, 300, -200)
    expect(moved).toEqual({ places: [A, spot(300, -200), START.places[2], START.places[3]], front: 1, slots })
    expect(move(moved, 1, 300, -200)).toBe(moved)
  })

  it('keeps the ground: a thing dragged off it stops at its edge', () => {
    near(move(START, 0, -900, -600).places[0], -550, -410)
    near(move(START, PHONE, -200, 900).places[PHONE], -200, 410)
  })

  it('pushes a thing out to 125 m from another, and leaves it alone where that puts it off the ground or on a third', () => {
    // 5 m to the left of the phone.
    near(move(START, 2, -35, 120).places[2], -155, 120)
    // Between satellite B and the edge of the ground, the way out leads off it.
    const edge = move(START, 1, 500, -120)
    expect(move(edge, 0, 540, -120)).toBe(edge)
    // 200 m apart there is no room between two of them.
    const pair = move(START, PHONE, -230, -60)
    expect(move(pair, 2, -300, -60)).toBe(pair)
  })

  it('puts a satellite on the line of the other two from 20 m away, and never the phone', () => {
    const on = move(START, 2, 100, -80)
    expect(offLine(on.places[2], A, B)).toBeLessThan(1e-9)
    expect(offLine(spot(100, -80), A, B)).toBeGreaterThan(17)
    expect(move(START, 2, 100, -70).places[2]).toEqual(spot(100, -70))
    expect(move(on, PHONE, -150, -80).places[PHONE]).toEqual(spot(-150, -80))
    expect(read(on).verdict).toBe('two-places')
  })

  it('leaves a satellite beside the line where a place on it would be too close to another', () => {
    // The phone stands 113 m from the line, so C comes to within 125 m of it before it is on it.
    const state = move(move(START, PHONE, -30, 25), 2, -34, -101)
    expect(gps.distance(state.places[2], state.places[PHONE])).toBeCloseTo(126.06, 2)
    expect(state.places[2]).toEqual(spot(-34, -101))
    expect(offLine(state.places[2], A, B)).toBeLessThan(GROUND.catches)
  })

  it('keeps a satellite on the line when it is dragged along it up against its neighbour', () => {
    const length = gps.distance(A, B)
    const way = spot((B.x - A.x) / length, (B.y - A.y) / length)
    // 15 m to the side of the line, and from 95 m of the one to 95 m of the other.
    for (let along = 95; along <= length - 95; along += 5) {
      const { places } = move(START, 2, A.x + way.x * along - way.y * 15, A.y + way.y * along + way.x * 15)
      expect(offLine(places[2], A, B)).toBeLessThan(1e-9)
      for (const end of [A, B]) expect(gps.distance(places[2], end)).toBeGreaterThan(125 - 1e-5)
    }
  })

  it('never lets two things come closer than 125 m or leave the ground, whatever a hand does', () => {
    const random = createRandom(8)
    let state = START
    for (let i = 0; i < 20_000; i++) {
      state = move(state, random.int(0, 3), random.int(-700, 700), random.int(-500, 500), random.int(0, 1) === 1)
      for (const [k, at] of state.places.entries()) {
        expect(Math.abs(at.x) <= GROUND.half.x && Math.abs(at.y) <= GROUND.half.y).toBe(true)
        for (const other of state.places.slice(k + 1)) expect(gps.distance(at, other)).toBeGreaterThan(125 - 1e-5)
      }
    }
  })
})

describe.each(['narrow', 'wide'] as const)('the keys on the %s drawing', (name) => {
  const sheet = SHEETS[name]
  /** Which way an arrow goes in the world. On a phone the ground is turned a quarter anticlockwise. */
  const keys = name === 'wide' ? { right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' } : { right: 'ArrowUp', up: 'ArrowLeft', down: 'ArrowRight' }
  const press = (state: State, index: number, key: string, far = false) => {
    const to = toWorld(sheet, keyTarget(moveOn(sheet), toStage(sheet, state.places[index]!), key, far)!)
    return reduce(state, { type: 'move', index, to, byKey: true, slots })
  }

  it('take C onto the line in six presses with Shift, and off it again with one', () => {
    let state = press(START, 2, keys.right, true)
    const seen: (string | number)[][] = []
    const look = () => seen.push([read(state).verdict, Math.round(read(state).miss), Math.round(read(state).ranges[2])])
    look()
    for (let i = 0; i < 5; i++) {
      state = press(state, 2, keys.up, true)
      look()
    }
    for (let i = 0; i < 3; i++) {
      state = press(state, 2, keys.down)
      look()
    }
    expect(seen).toEqual([
      ['one-place', 395, 328],
      ['one-place', 379, 248],
      ['one-place', 345, 188],
      ['one-place', 271, 171],
      ['one-place', 147, 208],
      ['two-places', 0, 278],
      ['one-place', 15, 270],
      ['one-place', 30, 263],
      ['one-place', 45, 255],
    ])
  })

  it('make the circles only touch, with everything on one level line', () => {
    let state = press(START, 2, keys.right, true)
    for (let i = 0; i < 4; i++) state = press(state, 2, keys.up, true)
    for (let i = 0; i < 6; i++) state = press(state, 2, keys.up)
    // The fourth press brings B within 20 m of the line, and there it stays.
    for (let i = 0; i < 4; i++) state = press(state, 1, keys.down)
    expect(read(state).verdict).toBe('two-places')
    state = press(state, PHONE, keys.up, true)
    for (let i = 0; i < 8; i++) state = press(state, PHONE, keys.up)
    expect(state.places.map(({ y }) => Math.round(y * 1e6) / 1e6)).toEqual([-60, -60, -60, -60])
    expect(read(state).verdict).toBe('touch')
  })

  it('stay 22 px inside the stage, and 31 px from its sides where a satellite has its focus ring', () => {
    const [width, px] = name === 'wide' ? [880, 620 / 880] : [360, 1]
    const ends = [-9999, 9999].map((far) => constrain(moveOn(sheet), spot(far, far), spot(0, 0)))
    for (const { x, y } of ends) {
      expect(Math.min(x, width - x) * px).toBeGreaterThanOrEqual(31)
      expect(Math.min(y, 440 - y) * px).toBeGreaterThanOrEqual(22)
    }
  })
})
