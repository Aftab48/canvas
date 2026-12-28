/** The rules of figure 5 of "How a phone decides to ring". tests/ring/essay.test.ts pins its numbers. */
import { expect, it } from 'vitest'
import * as ring from '@/lib/ring'
import { phoneRingFigure5 as words } from '@/strings/en'

const { EXAMPLE_STEPS, LONGEST_STEP_MS, RACE_SCALE_MS, roomFor, stretch } = ring

const race = (over: Partial<Record<ring.StartupStep, number>> = {}, order: ring.StartupOrder = 'show-first') => {
  const result = ring.budget({ ...EXAMPLE_STEPS, ...over }, order)
  if (!result.ok) throw new Error(result.problem)
  return result
}
const range = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

it('stops a step at 6 s, or where all four would leave the 12 s scale, and keeps to tenths of a second', () => {
  expect([LONGEST_STEP_MS, RACE_SCALE_MS]).toEqual([6_000, 12_000])
  expect(stretch(EXAMPLE_STEPS, 'voice', 3_749.9)).toEqual({ ...EXAMPLE_STEPS, voice: 3_700 })
  expect(stretch(EXAMPLE_STEPS, 'show', -50).show).toBe(0)
  expect(stretch(EXAMPLE_STEPS, 'show', 9_000).show).toBe(6_000)
  // 0.7 + 6.0 + 4.2 leave 1.1 s.
  expect(roomFor({ ...EXAMPLE_STEPS, show: 6_000 }, 'ringtone')).toBe(1_100)
  expect(stretch({ ...EXAMPLE_STEPS, show: 6_000 }, 'ringtone', 5_000).ringtone).toBe(1_100)
})

it('says the right thing in every state: verdict and caption agree with the race', () => {
  const seen = new Set<string>()
  const verdicts = new Set<string>()
  for (const order of ['show-first', 'connect-first'] as const)
    for (const last of [null, 'order', 'wake', 'show', 'ringtone', 'voice'] as const)
      for (const show of range(0, LONGEST_STEP_MS, 500))
        for (const ringtone of range(0, LONGEST_STEP_MS, 500))
          for (const voice of range(0, Math.min(LONGEST_STEP_MS, RACE_SCALE_MS - 700 - show - ringtone), 500)) {
            const now = race({ show, ringtone, voice }, order)
            const says = ring.raceVerdict(now)
            const caption = ring.raceCaption(now, order, last)
            expect(says === 'late').toBe(now.verdict === 'too-late')
            expect(says === 'exact').toBe(now.usedMs === 5_000)
            if (caption === 'show') expect([now.steps.filter(({ counts }) => counts).length, says]).toEqual([1, expect.not.stringMatching('late')])
            if (caption === 'free') expect(now.steps.find(({ id }) => id === last)!.startMs).toBeGreaterThanOrEqual(now.steps[1]!.endMs)
            // Apart from waking, which changes nothing in the race, the caption says whether it was lost, and where.
            if (last !== 'wake') expect(/late|last-(?!fits)/.test(caption)).toBe(says === 'late')
            if (caption.startsWith('last-') && caption !== 'last-fits') expect(caption).toBe(`last-${now.brokenBy}`)
            verdicts.add(says)
            seen.add(caption)
          }
  expect(ring.raceCaption(race(), 'show-first', null)).toBe('first')
  expect([...seen].sort()).toEqual(Object.keys(words.caption).sort())
  expect([...verdicts].sort()).toEqual(Object.keys(words.verdict).sort())
})

it('writes the library’s five seconds, its scale, its version and its date in the words', () => {
  const { caption, note, description } = words
  expect([ring.WINDOW_MS, RACE_SCALE_MS]).toEqual([5_000, 12_000])
  expect(caption.first).toContain('five seconds')
  expect(description('', 'show-first', '', false)).toMatch(/scale of 12 seconds.*window of 5 seconds/)
  expect(note(ring.MODEL.android)).toMatch(/Android 17: five seconds is the limit .* read on 29 December 2026/)
})
