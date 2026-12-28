import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const run = (lengths: Partial<Record<ring.StartupStep, number>>, order: ring.StartupOrder) => {
  const result = ring.budget({ wake: 0, show: 0, ringtone: 0, voice: 0, ...lengths }, order)
  if (!result.ok) throw new Error(result.problem)
  return result
}

it('uses the documented five seconds and names the page', () => {
  expect(ring.WINDOW_MS).toBe(5_000)
  expect(ring.WINDOW_SOURCE.url).toBe('https://developer.android.com/develop/background-work/services')
  expect(ring.WINDOW_SOURCE.quote).toContain('within five seconds')
})

describe('showing the call first', () => {
  it('passes at exactly 5,000 ms and not a millisecond later', () => {
    expect(run({ show: 5_000 }, 'show-first')).toMatchObject({ verdict: 'in-time', spareMs: 0, brokenBy: null, fault: null })
    expect(run({ show: 5_001 }, 'show-first')).toMatchObject({ verdict: 'too-late', spareMs: -1, brokenBy: 'show', fault: 'window-missed' })
  })

  it('counts nothing but showing the call', () => {
    const slow = run({ wake: 15_000, show: 300, ringtone: 9_000, voice: 20_000 }, 'show-first')
    expect(slow).toMatchObject({ verdict: 'in-time', usedMs: 300, spareMs: 4_700, window: { startMs: 15_000, endMs: 20_000 } })
    expect(slow.steps).toEqual([
      { id: 'wake', startMs: 0, endMs: 15_000, counts: false, breaks: false },
      { id: 'show', startMs: 15_000, endMs: 15_300, counts: true, breaks: false },
      // Side by side, once the call is showing.
      { id: 'ringtone', startMs: 15_300, endMs: 24_300, counts: false, breaks: false },
      { id: 'voice', startMs: 15_300, endMs: 35_300, counts: false, breaks: false },
    ])
  })
})

describe('connecting the voice first', () => {
  it('counts the ringtone and the voice too', () => {
    const early = run({ wake: 1_000, ringtone: 500, voice: 2_000, show: 300 }, 'connect-first')
    expect(early).toMatchObject({ verdict: 'in-time', usedMs: 2_800, spareMs: 2_200 })
    expect(early.steps.map(({ id, startMs, endMs, counts }) => [id, startMs, endMs, counts])).toEqual([
      ['wake', 0, 1_000, false],
      ['ringtone', 1_000, 1_500, true],
      ['voice', 1_500, 3_500, true],
      ['show', 3_500, 3_800, true],
    ])
  })

  it('names the step during which the window closed', () => {
    const brokenBy = (ringtone: number, voice: number, show: number) =>
      run({ ringtone, voice, show }, 'connect-first').brokenBy
    expect(brokenBy(1_000, 3_000, 1_000)).toBe(null)
    expect(brokenBy(1_000, 3_000, 1_001)).toBe('show')
    // The voice ends right on the line, so it is showing the call that goes over.
    expect(brokenBy(1_000, 4_000, 1)).toBe('show')
    expect(brokenBy(1_000, 4_001, 0)).toBe('voice')
    expect(brokenBy(5_001, 4_000, 400)).toBe('ringtone')
  })

  it('marks one step at most as the one that broke it', () => {
    const { steps } = run({ ringtone: 6_000, voice: 6_000, show: 6_000 }, 'connect-first')
    expect(steps.filter(({ breaks }) => breaks).map(({ id }) => id)).toEqual(['ringtone'])
  })
})

it('never counts waking, in either order', () => {
  for (const order of ['show-first', 'connect-first'] as const)
    expect(run({ wake: 19_999, show: 100 }, order)).toMatchObject({ verdict: 'in-time', usedMs: 100 })
})

it('allows steps of no length', () => {
  for (const order of ['show-first', 'connect-first'] as const)
    expect(run({}, order)).toMatchObject({ verdict: 'in-time', usedMs: 0, spareMs: 5_000 })
})

it('has example lengths where only the order makes the difference', () => {
  expect(run(ring.EXAMPLE_STEPS, 'show-first')).toMatchObject({ verdict: 'in-time', usedMs: 400 })
  expect(run(ring.EXAMPLE_STEPS, 'connect-first')).toMatchObject({ verdict: 'too-late', brokenBy: 'voice', usedMs: 5_500 })
})

it('says which length makes no sense', () => {
  const steps = { wake: 0, show: 0, ringtone: 0, voice: 0 }
  expect(ring.budget({ ...steps, show: -1 }, 'show-first')).toEqual({ ok: false, problem: 'bad-step', step: 'show' })
  expect(ring.budget({ ...steps, voice: NaN }, 'show-first')).toEqual({ ok: false, problem: 'bad-step', step: 'voice' })
  expect(ring.budget({ ...steps, wake: Infinity }, 'connect-first')).toEqual({ ok: false, problem: 'bad-step', step: 'wake' })
})
