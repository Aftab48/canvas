import { describe, expect, it } from 'vitest'
import { cancelling, isMoving, toldBy, type Action } from '@/content/train-ticket/figures/cancelling'
import * as rail from '@/lib/rail'

const { train, you } = rail.CANCEL_SOMEBODY
const [MEERA, FARHAN, TARA, SUNITA, ROHAN] = [0, 1, 5, 6, 7] as const
const { start, reduce } = cancelling(train, (before, after) => rail.cancelNews(before, after, you).key)
const after = (...actions: Action[]) => actions.reduce(reduce, start)
const cancel = (id: number): Action => ({ type: 'cancel', id })
const end: Action = { type: 'end' }

describe('the state of figures 1, 4 and 5', () => {
  it('starts with nobody moving and nothing to tell', () => {
    expect(isMoving(start)).toBe(false)
    expect(toldBy(start)).toEqual({ train, news: null })
    expect(after(cancel(MEERA), { type: 'reset' })).toBe(start)
  })

  it('tells the news with the last shot and not before', () => {
    const states = [0, 1, 2].map((at) => after(cancel(MEERA), { type: 'show', at }))
    expect(states.map((state) => [isMoving(state), toldBy(state).news])).toEqual([[true, null], [true, null], [false, 'in-past']])
    expect(states.map(({ shots, at }) => rail.seen(shots[at]!, you).status)).toEqual(['WL', 'CNF', 'CNF'])
  })

  it('has only one shot when nobody moves up, so the news is there at once', () => {
    const state = after(cancel(TARA))
    expect([state.shots.length, isMoving(state), toldBy(state).news]).toEqual([1, false, 'nobody'])
  })

  it('goes on from where everybody ends when the next one cancels during the replay', () => {
    const state = after(cancel(FARHAN), { type: 'show', at: 1 }, cancel(SUNITA))
    expect(state.now.train).toEqual(rail.cancel(rail.cancel(train, FARHAN).train, SUNITA).train)
    // Until then the words say what the reader was last told.
    expect(toldBy(state)).toEqual({ train, news: null })
    expect(toldBy(reduce(state, end)).news).toBe('up')
  })

  it('remembers who left and what they had, in order', () => {
    expect(after(cancel(FARHAN), end, cancel(ROHAN)).left).toEqual([
      { passenger: FARHAN, place: { on: 'berth', index: 1 } },
      { passenger: ROHAN, place: { on: 'berth', index: 1 } },
    ])
  })

  it('changes nothing for somebody who has no berth, or for a shot that is on already', () => {
    expect(after(cancel(ROHAN))).toBe(start)
    expect(after(cancel(you))).toBe(start)
    expect(after({ type: 'show', at: 3 }, end)).toBe(start)
    const state = after(cancel(MEERA))
    expect(reduce(reduce(state, cancel(MEERA)), { type: 'show', at: 0 })).toBe(state)
    expect(reduce(state, { type: 'show', at: 9 }).at).toBe(2)
  })
})
