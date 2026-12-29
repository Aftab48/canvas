import { describe, expect, it } from 'vitest'
import * as lift from '@/lib/lift'

const { moveLift, pressFloor } = lift

describe('pressFloor', () => {
  it('lights a floor and darkens it again', () => {
    expect(pressFloor({ floor: 3 }, 5)).toEqual({ floor: 3, riders: [5] })
    expect(pressFloor({ floor: 3, riders: [5, 8] }, 5)).toEqual({ floor: 3, riders: [8] })
  })

  it('does nothing on the lift’s own floor', () => {
    const start = { floor: 3, riders: [5] }
    expect(pressFloor(start, 3)).toBe(start)
  })

  it('clears the floors on the other side of the lift', () => {
    expect(pressFloor({ floor: 3, riders: [5, 8] }, 1)).toEqual({ floor: 3, riders: [1] })
  })

  it('takes four, and a fifth replaces the one pressed first', () => {
    expect(pressFloor({ floor: 0, riders: [6, 2, 9, 4] }, 1)).toEqual({ floor: 0, riders: [2, 9, 4, 1] })
  })
})

describe('moveLift', () => {
  it('drops the floor it stands on and those it has passed', () => {
    expect(moveLift({ floor: 3, riders: [5, 8] }, 5)).toEqual({ floor: 5, riders: [8] })
    expect(moveLift({ floor: 3, riders: [5, 8] }, 9)).toEqual({ floor: 9, riders: [] })
    expect(moveLift({ floor: 7, riders: [6, 1] }, 4)).toEqual({ floor: 4, riders: [1] })
  })

  it('keeps them all when it moves away from them', () => {
    expect(moveLift({ floor: 3, riders: [5, 8] }, 0)).toEqual({ floor: 0, riders: [5, 8] })
  })
})

it('gives only lifts that can be run, whatever is pressed and dragged', () => {
  let start: lift.Start = { floor: 4 }
  for (let i = 0; i < 2000; i++) {
    const floor = (i * 7 + (i >> 3)) % 10
    start = i % 3 ? pressFloor(start, floor) : moveLift(start, floor)
    expect(lift.simulate({ top: 9 }, [start], 'collective', []).problem).toBeNull()
    expect(start.riders?.length ?? 0).toBeLessThanOrEqual(4)
    expect(new Set(start.riders?.map((to) => to > start.floor)).size).toBeLessThanOrEqual(1)
  }
})
