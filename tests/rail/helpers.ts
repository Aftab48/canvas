import * as rail from '@/lib/rail'

const STOPS = 'ABCDEF'

/** 'AC' is the trip from the first station to the third, as the research writes it. */
export const trip = (name: string): rail.Trip => ({ from: STOPS.indexOf(name[0]!), to: STOPS.indexOf(name[1]!) })
export const nameOf = ({ from, to }: rail.Trip) => STOPS[from]! + STOPS[to]!

/** 'AC CF PQ:BE' as bookings. */
export const requests = (names: string): rail.Request[] =>
  names.split(' ').map((name) => (name.startsWith('PQ:') ? { trip: trip(name.slice(3)), quota: 'PQ' } : { trip: trip(name) }))

/** What everybody's ticket says: a berth counted from 1, as the research counts them, or a number in a queue. */
export const tickets = (train: rail.Train) =>
  train.passengers.map((_, id) => {
    const { status, number, place } = rail.standing(train, id)
    return status === 'CNF' ? `CNF ${place!.index + 1}` : number === null ? status : `${status} ${number}`
  })

export const berth = (index: number): rail.Place => ({ on: 'berth', index })
export const kinds = (steps: readonly rail.Step[]) => steps.map(({ kind, passengers }) => [kind, ...passengers])
