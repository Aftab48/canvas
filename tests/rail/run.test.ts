import { readFileSync, readdirSync } from 'node:fs'
import { expect, it } from 'vitest'
import * as rail from '@/lib/rail'
import { berth, kinds } from './helpers'

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1)

it('lists the fifteen trips of six stations', () => {
  expect(rail.TRIPS).toHaveLength(15)
  expect(new Set(rail.TRIPS.map(({ from, to }) => `${from} ${to}`)).size).toBe(15)
  expect(rail.TRIPS.every(rail.isTrip)).toBe(true)
})

it('draws a crowd that fills every leg and leaves both queues equally long', () => {
  for (const seed of SEEDS) {
    const { train, you, later, leaving } = rail.makeCrowd(seed)
    for (const index of train.berths.keys()) expect(rail.freeLegs(train, berth(index))).toEqual([])
    for (const quota of ['GN', 'PQ'] as const) {
      expect(train.passengers.filter((p) => p.quota === quota && rail.statusOf(p) === 'WL')).toHaveLength(5)
    }
    expect(you).toBe(train.passengers.length)
    expect([...leaving, you].sort((a, b) => a - b)).toEqual([...Array(you + 1 + later.length).keys()])
  }
  expect(rail.makeCrowd(7)).toEqual(rail.makeCrowd(7))
  expect(rail.makeCrowd(7)).not.toEqual(rail.makeCrowd(8))
})

it('lets nobody from the list in when nobody cancels, on any of these trains and by either rule', () => {
  for (const seed of SEEDS) for (const skip of [true, false]) {
    expect(rail.run(rail.makeCrowd(seed), { trip: { from: 0, to: 1 }, quota: 'GN', cancellations: 0, skip }).gotIn).toEqual([])
  }
})

it('changes only what the reader changes', () => {
  const crowd = rail.makeCrowd()
  const at = (cancellations: number, trip: rail.Trip) => rail.run(crowd, { trip, quota: 'GN', cancellations })
  const [a, b] = [at(8, { from: 0, to: 2 }), at(9, { from: 1, to: 5 })]
  const rest = ({ booked }: rail.Run) => booked.passengers.filter((_, id) => id !== crowd.you)
  expect(rest(a)).toEqual(rest(b))
  const leavers = ({ steps }: rail.Run) => kinds(steps).filter(([kind]) => kind === 'cancelled').map(([, id]) => id)
  expect(leavers(b)).toEqual(crowd.leaving.slice(0, 9))
  expect(leavers(b).slice(0, 8)).toEqual(leavers(a))
})

it('tells the steps in order, and stops at everybody', () => {
  const crowd = rail.makeCrowd()
  const input = { trip: { from: 0, to: 5 }, quota: 'GN' } as const
  const { steps, waiting, charted, gotIn } = rail.run(crowd, { ...input, cancellations: 14 })
  const release = steps.findIndex(({ kind }) => kind === 'released')
  expect(steps[release - 1]!.train).toBe(waiting)
  expect(steps.at(-1)!.train).toBe(charted)
  for (const id of gotIn) expect(['CNF', 'RAC']).toContain(rail.standing(charted, id).status)
  expect(rail.run(crowd, { ...input, cancellations: 999 })).toEqual(rail.run(crowd, { ...input, cancellations: crowd.leaving.length }))
  expect(rail.run(crowd, { ...input, cancellations: -1 })).toEqual(rail.run(crowd, { ...input, cancellations: 0 }))
})

it('reads no clock, no chance and no page, and imports nothing but the seeded chance', () => {
  const folder = new URL('../../lib/rail/', import.meta.url)
  for (const file of readdirSync(folder)) {
    const code = readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '')
    expect(code, file).not.toMatch(/Math\.random|Date\.now|new Date|performance\.|\bdocument\.|\bwindow\.|process\./)
    for (const [, from] of code.matchAll(/from '([^']+)'/g)) expect(from, file).toMatch(/^(\.\/\w+|\.\.\/random)$/)
  }
})
