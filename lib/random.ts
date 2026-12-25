/**
 * Seeded random numbers, so that a figure looks the same on every load and in every test.
 * The generator is sfc32, a small public-domain generator by Chris Doty-Humphrey.
 */
export interface Random {
  /** A float from `min` up to but not including `max`. Defaults to 0 to 1. */
  float(min?: number, max?: number): number
  /** A whole number from `min` to `max`, both included. */
  int(min: number, max: number): number
  /** One item of a non-empty list. */
  pick<T>(items: readonly T[]): T
  /** A shuffled copy. The list passed in is left alone. */
  shuffle<T>(items: readonly T[]): T[]
  /** A normally distributed number. */
  gaussian(mean?: number, deviation?: number): number
}

export function createRandom(seed: number): Random {
  let a = 0x9e3779b9
  let b = 0x243f6a88
  let c = seed | 0
  let d = 1

  const next = () => {
    const t = (a + b + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return (t >>> 0) / 2 ** 32
  }

  // Early outputs of nearby seeds resemble each other until the state has mixed.
  for (let i = 0; i < 12; i++) next()

  const float = (min = 0, max = 1) => min + next() * (max - min)
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1))

  return {
    float,
    int,
    pick(items) {
      if (items.length === 0) throw new RangeError('Cannot pick from an empty list')
      return items[int(0, items.length - 1)]!
    },
    shuffle(items) {
      const copy = [...items]
      for (let i = copy.length - 1; i > 0; i--) {
        const j = int(0, i)
        ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
      }
      return copy
    },
    gaussian(mean = 0, deviation = 1) {
      // Box-Muller. 1 - next() keeps the logarithm away from zero.
      const radius = Math.sqrt(-2 * Math.log(1 - next()))
      return mean + deviation * radius * Math.cos(2 * Math.PI * next())
    },
  }
}
