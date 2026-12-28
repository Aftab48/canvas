import { expect, it } from 'vitest'
import { samplesOf } from '../scripts/input-to-paint.mjs'

// Times are in microseconds, as in a trace.
const main = { pid: 1, tid: 1 }
const mark = (type: string, ts: number, callTime: number) => ({ ...main, ph: 'I', name: `input:${type}`, ts, args: { data: { callTime } } })
const work = (name: string, ts: number, end: number) => ({ ...main, ph: 'X', name, ts, dur: end - ts })

it('counts the time of an input once, in the innermost work of the main thread, and skips a frame that shows nothing new', () => {
  const { samples, unchanged } = samplesOf([
    // The page hears of this move 10 ms late. Its handler lays the page out for 1 ms, and the frame waits 2 ms.
    mark('pointermove', 1_000, 11_100),
    work('EventDispatch', 11_000, 17_000),
    work('FunctionCall', 11_100, 16_900),
    work('Layout', 12_000, 13_000),
    work('UpdateLayoutTree', 19_000, 22_000),
    work('Layout', 22_000, 24_000),
    work('PrePaint', 24_000, 25_000),
    work('Paint', 25_000, 28_000),
    work('Layerize', 28_000, 29_000),
    work('Commit', 29_000, 31_000),
    { ...work('RasterTask', 32_000, 33_500), tid: 2 },
    // Nothing on the page changed, and Chromium gave the frame up.
    mark('pointermove', 100_000, 100_200),
    work('EventDispatch', 100_100, 101_000),
    work('Commit', 101_000, 101_500),
    work('MainFrameAborted', 101_200, 101_400),
    // A tap says several things, and the click is what it is about.
    mark('pointerup', 200_000, 200_600),
    mark('click', 200_000, 201_000),
    work('EventDispatch', 200_500, 200_700),
    work('EventDispatch', 200_900, 202_000),
    work('Commit', 202_000, 203_000),
  ])
  expect(unchanged).toBe(1)
  expect(samples.map(({ kind }) => kind)).toEqual(['move', 'tap'])
  expect(samples[0]).toEqual({
    kind: 'move',
    total: 30,
    answer: 20,
    delay: 10,
    script: 5,
    style: 3,
    layout: 3,
    paint: 4,
    composite: 3,
    other: 2,
    raster: 1.5,
  })
  expect(samples[1]).toMatchObject({ total: 3, delay: 0.5, script: 1.3, composite: 1, other: 0.2 })
})
