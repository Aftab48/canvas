import { list, measure } from '@/kit/format'
import type { Moment } from '@/lib/lift'

/** The words for a moment, from strings/en.ts. */
interface Words {
  open: (when: string, floor: number, out: string, into: string) => string
  pass: (when: string, whom: string) => string
  /** "Asha gets", "Asha and Bilal get". `alone` for one person who isn't "you". */
  get: (names: string, alone: boolean) => string
}

/** What is read out when the reader puts the clock on a moment. `names` are those of `run.people`, and `you` is one of them. */
export function sayMoment(words: Words, moment: Moment, names: readonly string[], you?: number) {
  // The second that the clock prints: the last moment of a trip in figure 4 can stand a little after it.
  const when = measure(String(Math.floor(moment.at)), 's', true)
  /** "You" comes first, whoever goes through the doors first. */
  const named = (ids: readonly number[]) => list([...ids].sort((a, b) => Number(b === you) - Number(a === you)).map((id) => names[id]!))
  const get = (ids: readonly number[]) => (ids.length ? words.get(named(ids), ids.length === 1 && ids[0] !== you) : '')
  return moment.kind === 'pass' ? words.pass(when, named(moment.who)) : words.open(when, moment.floor, get(moment.out), get(moment.in))
}
