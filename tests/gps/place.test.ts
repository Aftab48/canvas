import { describe, expect, it } from 'vitest'
import { createRandom } from '@/lib/random'
import * as gps from '@/lib/gps'

const spot = (x: number, y: number) => ({ x, y })
const direction = ({ x, y }: gps.Point) => Math.atan2(y, x)

describe('alongRay', () => {
  const inner = spot(92, 144)
  const outer = spot(154, 198)

  it('leaves a point between the boxes where it is', () => {
    const kept = gps.alongRay(spot(120, -130), inner, outer)
    expect(kept.x).toBeCloseTo(120, 9)
    expect(kept.y).toBeCloseTo(-130, 9)
  })

  it.each([
    ['too near, out through a side', 10, 5, 92, 46],
    ['too near, out through the top', -10, -40, -36, -144],
    ['too far, in through a side', 308, 100, 154, 50],
    ['too far, in through the foot', 99, 396, 49.5, 198],
    ['straight right', 1, 0, 92, 0],
    ['straight up', 0, -900, 0, -198],
  ])('%s', (_, x, y, wantX, wantY) => {
    const moved = gps.alongRay(spot(x, y), inner, outer)
    expect(moved.x).toBeCloseTo(wantX, 9)
    expect(moved.y).toBeCloseTo(wantY, 9)
  })

  it('has no direction to keep at the centre', () => {
    expect(gps.alongRay(spot(0, 0), inner, outer)).toEqual(spot(0, 0))
  })

  it('always keeps the direction and lands between the boxes, and a second pass changes nothing', () => {
    const random = createRandom(1)
    for (let i = 0; i < 2000; i++) {
      const from = spot(random.float(-400, 400), random.float(-400, 400))
      const to = gps.alongRay(from, inner, outer)
      expect(direction(to)).toBeCloseTo(direction(from), 9)
      expect(Math.abs(to.x)).toBeLessThanOrEqual(outer.x + 1e-9)
      expect(Math.abs(to.y)).toBeLessThanOrEqual(outer.y + 1e-9)
      expect(Math.max(Math.abs(to.x) / inner.x, Math.abs(to.y) / inner.y)).toBeGreaterThanOrEqual(1 - 1e-9)
      expect(gps.distance(gps.alongRay(to, inner, outer), to)).toBeLessThan(1e-9)
    }
  })
})

describe('oclock', () => {
  const phone = spot(180, 220)

  it.each([
    [0, -50, 12],
    [50, 0, 3],
    [0, 50, 6],
    [-50, 0, 9],
    [30, -52, 1],
    [-1, -50, 12],
    [-30, -52, 11],
  ])('%i across and %i down is %i', (x, y, hour) => {
    expect(gps.oclock(phone, spot(phone.x + x, phone.y + y))).toBe(hour)
  })

  it('goes on to the next hour half way, all round, and never says 0', () => {
    for (let degrees = 0; degrees < 360; degrees++) {
      const way = ((degrees + 0.5) * Math.PI) / 180
      const hour = Math.round((degrees + 0.5) / 30) % 12 || 12
      expect(gps.oclock(phone, spot(phone.x + Math.sin(way), phone.y - Math.cos(way)))).toBe(hour)
    }
  })

  it('has an answer on top of the centre', () => {
    expect(gps.oclock(phone, phone)).toBe(12)
  })
})

describe('apart', () => {
  const others = [spot(0, 0), spot(300, 0)]

  it('pushes straight out from the nearest to exactly the gap', () => {
    const moved = gps.apart(spot(30, 40), others, 125)
    expect(moved.x).toBeCloseTo(75, 9)
    expect(moved.y).toBeCloseTo(100, 9)
    expect(gps.apart(spot(290, 0), others, 125).x).toBeCloseTo(175, 9)
  })

  it('leaves a point at the gap or beyond it, and one with nothing round it', () => {
    for (const point of [spot(125, 0), spot(0, 500)]) expect(gps.apart(point, others, 125)).toBe(point)
    expect(gps.apart(spot(1, 1), [], 125)).toEqual(spot(1, 1))
  })

  it('goes towards +x from on top of another', () => {
    expect(gps.apart(spot(300, 0), others, 125)).toEqual(spot(425, 0))
  })
})

describe('ontoLine', () => {
  const [a, b] = [spot(0, 0), spot(4, 3)] as const

  it('drops a point squarely onto the line when it is near enough', () => {
    // (4, 3) + 5 along the line and 5 square to it.
    const moved = gps.ontoLine(spot(8 - 3, 6 + 4), a, b, 5.001)
    expect(moved.x).toBeCloseTo(8, 9)
    expect(moved.y).toBeCloseTo(6, 9)
    const far = spot(8 - 3, 6 + 4)
    expect(gps.ontoLine(far, a, b, 4.999)).toBe(far)
  })

  it('takes the line as endless, both ways', () => {
    expect(gps.ontoLine(spot(-400, -300), a, b, 1).x).toBeCloseTo(-400, 9)
  })

  it('has no line through one place', () => {
    const point = spot(1, 1)
    expect(gps.ontoLine(point, a, { ...a }, 100)).toBe(point)
  })
})

describe('bunch', () => {
  const rest = [225, 315, 405, 495]
  const gaps = (angles: number[]) => angles.map((angle, i) => (i ? angle - angles[i - 1]! : angle + 360 - angles.at(-1)!))

  it('turns one bead alone while there is room', () => {
    expect(gps.bunch(rest, 1, 350, 25)).toEqual([225, 350, 405, 495])
    expect(gps.bunch(rest, 1, 260, 25)).toEqual([225, 260, 405, 495])
    expect(rest).toEqual([225, 315, 405, 495])
  })

  it('pushes the beads ahead of it, clockwise and anticlockwise', () => {
    expect(gps.bunch(rest, 0, 392, 25)).toEqual([392, 417, 442, 495])
    expect(gps.bunch(rest, 3, 330, 25)).toEqual([225, 280, 305, 330])
  })

  it('pushes across the join between the last bead and the first', () => {
    // D goes clockwise into A, which stands at 225 + 360 = 585.
    expect(gps.bunch(rest, 3, 570, 25)).toEqual([235, 315, 405, 570])
    // A goes anticlockwise into D, which stands at 495 - 360 = 135.
    expect(gps.bunch(rest, 0, 150, 25)).toEqual([150, 315, 405, 485])
  })

  it('takes the short way round, so a pointer may give any turn of the angle', () => {
    for (const to of [-125, 235, 595]) expect(gps.bunch(rest, 0, to, 25)).toEqual([235, 315, 405, 495])
  })

  it('never lets two beads closer than the gap, or past one another', () => {
    const random = createRandom(4)
    let angles = rest
    for (let i = 0; i < 5000; i++) {
      angles = gps.bunch(angles, random.int(0, 3), random.float(0, 360), 25)
      for (const gap of gaps(angles)) expect(gap).toBeGreaterThan(25 - 1e-9)
      expect(gaps(angles).reduce((sum, gap) => sum + gap, 0)).toBeCloseTo(360, 6)
    }
  })
})
