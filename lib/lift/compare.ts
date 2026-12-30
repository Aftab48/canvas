import type { Run } from './simulate'

export interface Comparison {
  /** How many of the people who came wait longer in the second run than in the first, and how many wait less. */
  waitLonger: number
  waitLess: number
  /** How many are home sooner in the second run, and how many later. */
  homeSooner: number
  homeLater: number
  /** How many wait longer and are home sooner all the same. */
  both: number
}

/** The same people under two rules. */
export function compare(first: Run, second: Run): Comparison {
  const pairs = first.people.filter(({ aboard }) => !aboard).map((a) => {
    const b = second.people[a.id]!
    return { wait: b.wait - a.wait, home: b.home - a.home }
  })
  const count = (test: (pair: { wait: number; home: number }) => boolean) => pairs.filter(test).length
  return {
    waitLonger: count(({ wait }) => wait > 0),
    waitLess: count(({ wait }) => wait < 0),
    homeSooner: count(({ home }) => home < 0),
    homeLater: count(({ home }) => home > 0),
    both: count(({ wait, home }) => wait > 0 && home < 0),
  }
}
