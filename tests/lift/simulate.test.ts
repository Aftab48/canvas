import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const p = (at: number, from: number, to: number): lift.Person => ({ at, from, to })
const run = (top: number, starts: lift.Start[], rule: lift.Rule, people: lift.Person[], park?: number) => {
  const done = lift.simulate({ top, park }, starts, rule, people)
  expect(done.problem).toBeNull()
  return done
}
const waits = ({ people }: lift.Run) => people.map(({ wait }) => wait)
const homes = ({ people }: lift.Run) => people.map(({ home }) => home)
/** Lift, floor and second of every time doors opened. */
const opened = ({ events }: lift.Run) =>
  events.flatMap((event) => (event.kind === 'open' ? [[event.lift, event.floor, event.at]] : []))

describe('the examples worked by hand', () => {
  const hook: lift.Start[] = [{ floor: 8, riders: [0] }]

  it('A: the lift that passes you brings you home in the same second', () => {
    const passed = run(8, hook, 'collective', [p(0, 3, 7)])
    expect(opened(passed)).toEqual([[0, 0, 21], [0, 3, 38], [0, 7, 57]])
    expect([waits(passed)[0], homes(passed)]).toEqual([38, [57, 21]])
    expect(passed.events).toContainEqual({
      at: 10, kind: 'pass', lift: 0, floor: 3, going: 1, why: 'other-way', level: 12,
    })
    const stopped = run(8, hook, 'nearest', [p(0, 3, 7)])
    expect([waits(stopped)[0], homes(stopped)]).toEqual([15, [57, 32]])
    expect(stopped.people[0]).toMatchObject({ astray: 3 })
  })

  it('B: three callers under three rules', () => {
    const callers = [p(0, 6, 0), p(1, 2, 0), p(2, 8, 0)]
    const by = (rule: lift.Rule) => run(8, [{ floor: 4 }], rule, callers)
    expect(opened(by('first'))).toEqual([[0, 6, 9], [0, 2, 28], [0, 8, 51], [0, 0, 78]])
    expect(opened(by('collective'))).toEqual([[0, 8, 13], [0, 6, 28], [0, 2, 47], [0, 0, 62]])
    expect(opened(by('nearest'))).toEqual([[0, 6, 9], [0, 8, 24], [0, 2, 47], [0, 0, 62]])
    expect(waits(by('collective'))).toEqual([28, 46, 11])
    expect(waits(by('first'))).toEqual([9, 27, 49])
  })

  it('C: the further lift is sooner', () => {
    const lifts: lift.Start[] = [{ floor: 9 }, { floor: 7, riders: [6] }]
    expect(lift.assign(lifts, 4, -1)).toEqual({
      answers: [{ seconds: 15, stops: [], floors: 5 }, { seconds: 22, stops: [6], floors: 3 }],
      soonest: 0,
      closest: 1,
    })
    expect(run(9, lifts, 'collective', [p(0, 4, 0)]).people[0]).toMatchObject({ lift: 0, wait: 15 })
    expect(run(9, lifts, 'closest', [p(0, 4, 0)]).people[0]).toMatchObject({ lift: 1, wait: 22 })
  })

  it('D: eight people, one lift or two', () => {
    const eight = [2, 4, 6, 8, 2, 4, 6, 8].map((to) => p(0, 0, to))
    const buttons = run(8, [{ floor: 0 }, { floor: 0 }], 'collective', eight)
    expect(homes(buttons)).toEqual([22, 37, 52, 67, 22, 37, 52, 67])
    expect(buttons.averageJourney).toBe(44.5)
    const grouped = run(8, [{ floor: 0 }, { floor: 0 }], 'grouped', eight)
    expect(grouped.people.map((person) => person.lift)).toEqual([0, 1, 0, 1, 0, 1, 0, 1])
    expect(homes(grouped)).toEqual([18, 22, 37, 41, 18, 22, 37, 41])
    expect(grouped.averageJourney).toBe(29.5)
  })
})

describe('the other vectors', () => {
  it('lets somebody walk in up to the second the doors begin to close', () => {
    const done = run(5, [{ floor: 0 }], 'collective', [p(0, 0, 5), p(5, 0, 5), p(7, 0, 5)])
    expect([waits(done), homes(done)]).toEqual([[2, 0, 38], [24, 24, 66]])
  })

  it('leaves the ninth person for the next time', () => {
    const done = run(5, [{ floor: 0 }], 'collective', Array.from({ length: 9 }, () => p(0, 0, 5)))
    expect(waits(done)).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 54])
    expect(homes(done)).toEqual([28, 28, 28, 28, 28, 28, 28, 28, 75])
  })

  it('takes the first of two callers its way, and then the other', () => {
    const done = run(8, [{ floor: 0 }], 'collective', [p(0, 4, 8), p(0, 4, 0)])
    expect(done.people.map(({ boarded, home }) => [boarded, home])).toEqual([[13, 32], [51, 70]])
  })

  it('sends another lift when the one coming is full', () => {
    const full: lift.Start = { floor: 6, riders: Array.from({ length: 8 }, () => 0) }
    const done = run(8, [full, { floor: 0 }], 'collective', [p(0, 3, 0)])
    expect(done.people[0]).toMatchObject({ lift: 1, wait: 11 })
  })

  it('starves the eighth floor only when the nearest call goes first', () => {
    const people = [p(1, 8, 0), ...lift.stream(20, 600)]
    const zoya = (rule: lift.Rule) => waits(run(8, [{ floor: 0 }], rule, people))[0]
    expect([zoya('first'), zoya('collective'), zoya('nearest')]).toEqual([28, 39, 643])
  })
})
