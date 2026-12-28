import { afterEach, beforeEach, expect, it, vi } from 'vitest'

let leave: () => void
let persist: (typeof import('@/islands/files'))['persist']

beforeEach(async () => {
  vi.useFakeTimers()
  vi.resetModules()
  const page = new EventTarget()
  leave = () => page.dispatchEvent(new Event('beforeunload'))
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page))
  ;({ persist } = await import('@/islands/files'))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** A file that never arrives. */
function missingFile() {
  const attempt = vi.fn(async (firstTry: boolean) => {
    throw new Error(`did not load, ${firstTry ? 'first' : 'later'} try`)
  })
  const report = vi.fn()
  void persist(attempt, report)
  return {
    /** How often the file has been asked for, and how many failures were reported, once so many seconds have gone by. */
    after: async (seconds: number) => {
      await vi.advanceTimersByTimeAsync(seconds * 1000)
      return [attempt.mock.calls.length, report.mock.calls.length]
    },
    report,
  }
}

it('on a page that stays, reports a failure after a second and tries again after 1, 2, 4, 8 and then every 16', async () => {
  const { after, report } = missingFile()
  expect(await after(0.9)).toEqual([1, 0])
  expect(await after(0.2)).toEqual([2, 1])
  expect(report.mock.lastCall).toEqual([new Error('did not load, first try')])
  expect(await after(1)).toEqual([2, 2])
  expect(await after(1)).toEqual([3, 2])
  expect(await after(4)).toEqual([4, 3])
  expect(await after(8)).toEqual([5, 4])
  expect(await after(16)).toEqual([6, 5])
  expect(await after(16)).toEqual([7, 6])
})

it('on a page that is being left, neither reports the files the browser dropped nor asks for them again', async () => {
  leave()
  const { after } = missingFile()
  // The old page is still there for as long as the next one takes to answer.
  expect(await after(9)).toEqual([1, 0])
})

it('hears of a page that is left just after a failure', async () => {
  const { after } = missingFile()
  expect(await after(0.5)).toEqual([1, 0])
  leave()
  expect(await after(9)).toEqual([1, 0])
})

it('carries on when the link led nowhere, to a download for example, and the page stayed', async () => {
  leave()
  const { after } = missingFile()
  expect(await after(11)).toEqual([2, 1])
  expect(await after(2)).toEqual([3, 2])
})
