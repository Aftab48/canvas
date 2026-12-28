import { describe, expect, it } from 'vitest'
import * as gps from '@/lib/gps'

const model: gps.CityModel = { noise: { sigma: 0, seed: 1 }, trust: 20, help: { sigma: 20, seed: 4 }, confidence: 0.95 }
const phone = { x: 0, y: 0 }
/** Satellites 1,000 m away in these directions, in degrees. */
const around = (...directions: number[]) =>
  directions.map((degrees) => ({ x: 1000 * Math.cos((degrees * Math.PI) / 180), y: 1000 * Math.sin((degrees * Math.PI) / 180) }))
const judge = (city: Partial<gps.City>, switches: { help?: boolean; reflections?: boolean } = {}) =>
  gps.judgeCity({ satellites: around(45, 135, 225, 315), buildings: [], ...city }, phone, { help: false, reflections: false, ...switches }, model)

describe('what the phone hears in the city', () => {
  it('puts the dot on the phone when every signal comes straight and there is no noise', () => {
    const { heard, late, blocked, dot, alone, rough, verdict } = judge({})
    expect([heard, late, blocked, rough, verdict]).toEqual([4, 0, 0, null, 'close'])
    expect(dot!.miss).toBeCloseTo(0, 6)
    expect(dot!.isHeld).toBe(true)
    expect(alone).toBe(dot)
  })

  it('leaves out a blocked signal, and hears it late when a wall across the way reflects it', () => {
    // A block in the way of the satellite straight to the right, and a long wall below that shows the way round it.
    const satellites = around(0, 120, 240, 300)
    const block = { x: 50, y: -10, width: 20, height: 20 }
    const wall = { x: -200, y: 100, width: 1500, height: 20 }
    expect(judge({ satellites, buildings: [block, wall] })).toMatchObject({ heard: 2, late: 0, blocked: 2, alone: null, verdict: 'no-fix' })
    const { signals, heard, late } = judge({ satellites, buildings: [block, wall] }, { reflections: true })
    expect([heard, late, signals[0]!.state]).toEqual([3, 1, 'reflected'])
    expect(signals[0]!.extra).toBeCloseTo(2 * Math.hypot(500, 100) - 1000, 6)
  })

  it('hears nothing inside a building, and falls back on the rough place there', () => {
    const buildings = [{ x: -20, y: -20, width: 40, height: 40 }]
    expect(judge({ buildings })).toMatchObject({ heard: 0, isIndoors: true, dot: null, alone: null, verdict: 'no-fix-indoors' })
    const { dot, rough, alone, verdict } = judge({ buildings }, { help: true })
    expect(alone).toBeNull()
    expect(dot!.at).toMatchObject({ x: rough!.x, y: rough!.y })
    expect(verdict).toBe('off')
  })

  it('draws the dot towards the rough place with the help on, and still says where the satellites alone put it', () => {
    const { dot, rough, alone } = judge({}, { help: true })
    expect(alone!.miss).toBeCloseTo(0, 6)
    expect(dot!.miss).toBeGreaterThan(1)
    expect(dot!.miss).toBeLessThan(gps.distance(rough!, phone))
  })
})

describe('the verdict and the caption', () => {
  const dot = (miss: number, isHeld = true) => ({ miss, isHeld }) as gps.CityDot
  /** Six signals, some of them late or blocked. */
  const caption = (reading: Partial<gps.CityReading>, isAtRest = false) => {
    const { late = 0, blocked = 0 } = reading
    return gps.cityCaption({ late, blocked, heard: 6 - blocked, isIndoors: false, rough: null, dot: null, alone: null, ...reading } as gps.CityReading, isAtRest)
  }
  const rough = { x: 0, y: 0, sigma: 20 }

  it('goes by the metres that the readout prints: 10 is a little off, and so is 30', () => {
    // Indoors the dot is the rough place, which is as far off as its spread says.
    const buildings = [{ x: -20, y: -20, width: 40, height: 40 }]
    const off = (sigma: number) =>
      gps.judgeCity({ satellites: around(45, 135, 225, 315), buildings }, phone, { help: true, reflections: false }, { ...model, help: { ...model.help, sigma } })
    const unit = off(1).dot!.miss
    expect([9.4, 9.6, 30.4, 30.6].map((metres) => off(metres / unit).verdict)).toEqual(['close', 'off', 'off', 'jumped'])
  })

  it('compares two dots with the help on, whatever else is true', () => {
    expect(caption({ rough, dot: dot(24), blocked: 6 })).toBe('help-only')
    expect(caption({ rough, dot: dot(12), blocked: 4 })).toBe('help-needed')
    expect(caption({ rough, dot: dot(12.4), alone: dot(11.6) })).toBe('help-same')
    expect(caption({ rough, dot: dot(12.6), alone: dot(12.4) }, true)).toBe('help')
  })

  it('says why there is no dot', () => {
    expect(caption({ isIndoors: true, blocked: 6 })).toBe('indoors')
    expect(caption({ blocked: 4 })).toBe('too-few')
    expect(caption({ blocked: 3 })).toBe('no-fix')
  })

  it('speaks of the default state, then of a dot that is wrong, of late signals, of blocked ones, and else of clear ones', () => {
    expect(caption({ dot: dot(32), late: 1, blocked: 2 }, true)).toBe('start')
    expect(caption({ dot: dot(50, false), late: 1 })).toBe('outside')
    expect(caption({ dot: dot(9.4), late: 3 })).toBe('shared')
    expect(caption({ dot: dot(9.6), late: 3 })).toBe('late')
    expect(caption({ dot: dot(2), late: 2, blocked: 2 })).toBe('late')
    expect(caption({ dot: dot(4), blocked: 2 })).toBe('blocked')
    expect(caption({ dot: dot(4), blocked: 1 })).toBe('clear')
  })
})
