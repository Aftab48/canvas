/** What the essay's figures say, in the states they start in and after the action each is about. */
import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const lifts = (count: number): lift.Start[] => Array.from({ length: count }, () => ({ floor: 0 }))
const { simulate } = lift

describe('figure 1: press the button', () => {
  const press = (to: number, rule: lift.Rule) => {
    const { people } = simulate({ top: 8 }, [{ floor: 8, riders: [0] }], rule, [{ at: 0, from: 3, to }])
    return [people[0]!.wait, people[0]!.home, people[1]!.home]
  }

  it('brings somebody going up home in the same second, from floor 6 up', () => {
    expect([press(7, 'collective'), press(7, 'nearest')]).toEqual([[38, 57, 21], [15, 57, 32]])
    for (const to of [6, 7, 8]) expect(press(to, 'collective')[1]).toBe(press(to, 'nearest')[1])
  })

  it('does not for 4 and 5, where the nearest rule takes them up before it takes the rider down', () => {
    expect([press(4, 'collective'), press(4, 'nearest')]).toEqual([[38, 51, 21], [15, 28, 47]])
    expect([press(5, 'collective'), press(5, 'nearest')]).toEqual([[38, 53, 21], [15, 30, 51]])
  })

  it('stops for somebody going down under both rules', () => {
    expect([press(0, 'collective'), press(0, 'nearest')]).toEqual([[15, 32, 32], [15, 32, 32]])
  })
})

it('figure 2: she pressed first, is passed, and all three are home 16 seconds sooner', () => {
  const callers = [{ at: 0, from: 6, to: 0 }, { at: 1, from: 2, to: 0 }, { at: 2, from: 8, to: 0 }]
  const by = (rule: lift.Rule) => simulate({ top: 8 }, [{ floor: 4 }], rule, callers)
  expect(by('collective').events).toContainEqual(
    expect.objectContaining({ kind: 'pass', at: 4, floor: 6, why: 'other-way' }),
  )
  expect(by('first').people.map(({ home }) => home)).toEqual([78, 78, 78])
  expect(by('nearest').people.map(({ home }) => home)).toEqual([62, 62, 62])
  expect(by('collective').people.map(({ home }) => home)).toEqual([62, 62, 62])
})

describe('figure 3: wait on the eighth floor', () => {
  const day = (rule: lift.Rule, every: number, until = 600) =>
    simulate({ top: 8 }, lifts(1), rule, [{ at: 1, from: 8, to: 0 }, ...lift.stream(every, until)])
  const zoya = (...of: Parameters<typeof day>) => day(...of).people[0]!.wait

  it('leaves her there for as long as the stream lasts, once it is dense enough', () => {
    expect([30, 24, 22, 21, 20, 15].map((every) => zoya('nearest', every))).toEqual([39, 39, 80, 162, 643, 645])
    expect([30, 24, 22, 21, 20, 15].map((every) => zoya('collective', every))).toEqual([39, 39, 39, 39, 39, 39])
    expect([300, 600, 1200].map((until) => zoya('nearest', 20, until))).toEqual([326, 643, 1229])
  })

  it('shows in the average too, unless she is left out of it', () => {
    const [bad, good] = [day('nearest', 20), day('collective', 20)]
    expect([bad.averageWait, good.averageWait].map(Math.round)).toEqual([32, 13])
    const others = ({ people }: lift.Run) => people.slice(1).reduce((sum, { wait }) => sum + wait, 0) / 30
    expect([others(bad), others(good)].map((wait) => wait.toFixed(1))).toEqual(['11.5', '11.7'])
  })
})

it('figure 4: four stops cost 44 seconds, and twice the speed gives back 2 of them', () => {
  const four = [2, 4, 6, 8]
  expect(lift.trip(0, 10, four)).toMatchObject({ seconds: 69, direct: 25, lost: 44, stop: 11, worth: 5.5 })
  expect(lift.trip(0, 10, [5])).toMatchObject({ seconds: 36, lost: 11 })
  expect(lift.trip(0, 10, four, 3)).toMatchObject({ seconds: 67, direct: 17, lost: 50, stop: 12.9, worth: 12.9 })
})

it('figure 5: the closest of three lifts comes last', () => {
  const start: lift.Start[] = [{ floor: 9 }, { floor: 7, riders: [6] }, { floor: 3, riders: [5, 8] }]
  expect(lift.assign(start, 4, -1)).toEqual({
    answers: [
      { seconds: 15, stops: [], floors: 5 },
      { seconds: 22, stops: [6], floors: 3 },
      { seconds: 45, stops: [5, 8], floors: 1 },
    ],
    soonest: 0,
    closest: 2,
  })
  // With nothing to do on the way, the closest is always the soonest.
  const idle = start.map(({ floor }) => ({ floor }))
  expect(lift.assign(idle, 4, -1)).toMatchObject({ soonest: 2, closest: 2 })
})

describe('figure 6: say your floor first', () => {
  const queue = (when: lift.TimeOfDay) => {
    const people = lift.crowd({ top: 10, when, perMinute: 24, minutes: 1, seed: 122 })
    const [buttons, grouped] = (['collective', 'grouped'] as const).map((rule) =>
      simulate({ top: 10 }, lifts(3), rule, people),
    ) as [lift.Run, lift.Run]
    const facts = [buttons, grouped].map(({ stops, averageWait, averageJourney }) => [
      stops, averageWait.toFixed(1), averageJourney.toFixed(1),
    ])
    return { facts, ...lift.compare(buttons, grouped) }
  }

  it('saves stops in the morning and none at lunch', () => {
    expect(queue('morning')).toEqual({
      facts: [[25, '29.4', '74.8'], [23, '33.4', '62.6']],
      waitLonger: 17, waitLess: 5, homeSooner: 14, homeLater: 6, both: 9,
    })
    expect(queue('lunch')).toMatchObject({ facts: [[24, '40.0', '73.7'], [24, '37.4', '66.6']], both: 3 })
  })
})

describe('figure 7: run the building', () => {
  const wait = (perMinute: number, count = 3, park?: number, when: lift.TimeOfDay = 'morning') =>
    Math.round(
      simulate(
        { top: 10, park }, lifts(count), 'collective', lift.crowd({ top: 10, when, perMinute, minutes: 20, seed: 194 }),
      ).averageWait,
    )

  it('keeps the wait low and then lets it jump', () => {
    expect([2, 4, 6, 8, 10, 12, 14, 16].map((perMinute) => wait(perMinute))).toEqual([12, 11, 12, 16, 22, 41, 108, 165])
  })

  it('is saved by a fourth lift when it is full, and by sending idle lifts down when it is quiet', () => {
    expect([wait(14, 3), wait(14, 4)]).toEqual([108, 19])
    expect([wait(2, 3), wait(2, 3, 0)]).toEqual([12, 4])
    expect([wait(12, 3), wait(12, 3, 0)]).toEqual([41, 35])
  })
})
