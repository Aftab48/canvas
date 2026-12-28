import { describe, expect, it } from 'vitest'
import { duration } from '@/kit/format'
import * as ring from '@/lib/ring'
import { phoneRingFigure2 as words } from '@/strings/en'

describe('relayAt', () => {
  it('says of each stop and handover whether the call has passed it', () => {
    const { stops, handovers, done, reach } = ring.relayAt(3, null)
    expect(stops).toEqual(['passed', 'passed', 'here', 'ahead', 'ahead', 'ahead'])
    expect(handovers).toEqual(['done', 'done', 'ahead', 'ahead', 'ahead'])
    expect([done, reach]).toEqual([2, 6])
  })

  it('shows a break ahead of the call, and nothing past it, before the call gets there', () => {
    const { stops, handovers, verdict, caption, second } = ring.relayAt(1, 'start')
    expect(stops).toEqual(['here', 'ahead', 'ahead', 'never', 'never', 'never'])
    expect(handovers).toEqual(['ahead', 'ahead', 'broken', 'never', 'never'])
    expect([verdict, caption, second]).toEqual(['waiting', 'server', 'unneeded'])
  })

  it('takes the call no further than the break, and no further back than the server', () => {
    for (const { id } of ring.HANDOVERS) expect(ring.relayAt(6, id)).toEqual(ring.relayAt(ring.relayAt(1, id).reach, id))
    expect(ring.relayAt(0, null)).toEqual(ring.relayAt(1, null))
    expect(ring.relayAt(9, null).stop).toBe('voice')
  })

  it('has a place for the break beside the relay and one on each handover', () => {
    expect(ring.BREAKS).toEqual([null, 'send', 'deliver', 'start', 'show', 'join'])
  })

  it('goes with captions that spell out the library’s own limits', () => {
    const { ringMs, serverGivesUpMs, pushLifetimeMs } = ring.TIMES
    const says = (ms: number) => duration(ms, { spoken: true })
    expect(words.caption.screen).toContain(`for ${says(ringMs)} at most`)
    expect(words.caption.show).toContain(`after ${says(ring.FAULTS[ring.CUTS.show].afterMs)} it counts as missed`)
    expect(words.caption.deliver).toContain(`gives up after ${duration(serverGivesUpMs)}.`)
    expect(says(pushLifetimeMs)).toBe('1 minute')
  })
})
