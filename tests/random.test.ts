import { describe, expect, it } from 'vitest'
import { createRandom } from '@/lib/random'

const times = <T>(n: number, make: () => T) => Array.from({ length: n }, make)

// Figures and their tests depend on these exact sequences. If one changes, every drawing that uses
// the generator changes with it, so treat a failure here as a bug in the generator, not in the test.
describe('fixed sequences for seed 1', () => {
  it('float', () => {
    const random = createRandom(1)
    expect(times(4, () => random.float())).toEqual([
      0.7822727714665234, 0.27532708551734686, 0.9936929049436003, 0.7132768968585879,
    ])
  })

  it('float in a range', () => {
    const random = createRandom(1)
    expect(times(2, () => random.float(-10, 10))).toEqual([5.645455429330468, -4.493458289653063])
  })

  it('int', () => {
    const random = createRandom(1)
    expect(times(12, () => random.int(1, 6))).toEqual([5, 2, 6, 5, 1, 1, 6, 1, 5, 4, 6, 5])
  })

  it('pick', () => {
    const random = createRandom(1)
    expect(times(6, () => random.pick(['a', 'b', 'c'])).join('')).toBe('caccaa')
  })

  it('shuffle', () => {
    expect(createRandom(1).shuffle([1, 2, 3, 4, 5, 6, 7, 8])).toEqual([3, 8, 5, 1, 4, 6, 2, 7])
  })

  it('gaussian', () => {
    const random = createRandom(1)
    // Logarithm and cosine may differ in the last digit between engines.
    expect(random.gaussian()).toBeCloseTo(-0.2767011654906342, 12)
    expect(random.gaussian(100, 5)).toBeCloseTo(100 + 5 * -0.7279637576879239, 10)
  })
})

describe('behaviour for any seed', () => {
  it('gives nearby seeds unrelated sequences', () => {
    expect(createRandom(2).float()).toBe(0.10042161704041064)
  })

  it('stays inside its bounds and reaches both ends of an integer range', () => {
    const random = createRandom(42)
    const floats = times(10_000, () => random.float(2, 3))
    expect(Math.min(...floats)).toBeGreaterThanOrEqual(2)
    expect(Math.max(...floats)).toBeLessThan(3)
    expect(new Set(times(1_000, () => random.int(-2, 2)))).toEqual(new Set([-2, -1, 0, 1, 2]))
  })

  it('draws a normal distribution with the mean and deviation asked for', () => {
    const random = createRandom(7)
    const sample = times(20_000, () => random.gaussian(10, 2))
    const mean = sample.reduce((sum, x) => sum + x, 0) / sample.length
    const variance = sample.reduce((sum, x) => sum + (x - mean) ** 2, 0) / sample.length
    expect(mean).toBeCloseTo(10, 1)
    expect(Math.sqrt(variance)).toBeCloseTo(2, 1)
  })

  it('leaves the shuffled list alone and refuses to pick from nothing', () => {
    const items = [1, 2, 3]
    createRandom(1).shuffle(items)
    expect(items).toEqual([1, 2, 3])
    expect(() => createRandom(1).pick([])).toThrow(RangeError)
  })
})
