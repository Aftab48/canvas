// Measures how long a figure takes from a touch to the paint that answers it, and where that time goes: Chromium, a
// window of 360 px, touch input, the main thread slowed four times.
//
//   npm run paint -- <page> <figure> [--on <name>] [--against <page>] [--loads <n>] [--inputs <n>] [--trace <file>]
//
// <page> is a page of out/, which this serves by itself, such as qr-code or lab/kit, or a whole address. It has no slash
// in front, because Git Bash turns /qr-code into a Windows path. <figure> is the figure's number. kit/README.md says how
// to read what this prints.
import { chromium, devices } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { parseArgs } from 'node:util'
import { isMain } from './is-main.mjs'
import { serve } from './serve-out.mjs'

const SLOWED = 4
/** Pixels that a drag goes at each step, so that a handle which keeps to a grid moves at nearly every one. */
const STEP = { x: 9, y: 7 }
/** Milliseconds between two inputs. Each one is painted before the next arrives. */
const PAUSE = 110

/** What Chromium calls its work in a trace. Work inside other work is taken out of it and counted once. */
const PART = {
  EventDispatch: 'script',
  FunctionCall: 'script',
  RunMicrotasks: 'script',
  TimerFire: 'script',
  FireAnimationFrame: 'script',
  MinorGC: 'script',
  MajorGC: 'script',
  UpdateLayoutTree: 'style',
  Layout: 'layout',
  PrePaint: 'paint',
  Paint: 'paint',
  Layerize: 'composite',
  Commit: 'composite',
}
const PARTS = ['delay', 'script', 'style', 'layout', 'paint', 'composite', 'other']
/** What a frame answers, by the first of these events that led to it. The page is made to mark each of them. */
const KINDS = [
  ['click', 'tap'],
  ['pointerdown', 'press'],
  ['pointermove', 'move'],
  ['input', 'move'],
  ['pointerup', 'release'],
]

/**
 * Every input in a trace that led to a paint: what kind it was, the milliseconds from its own timestamp to the end of
 * the frame that shows it, and the share of each part. `answer` is all of it but the delay before the page hears of the
 * input. `raster` runs on other threads, which nothing slows.
 */
export function samplesOf(events) {
  const marks = events.filter(({ name }) => name.startsWith('input:'))
  if (marks.length === 0) return { samples: [], unchanged: 0 }
  const { pid, tid } = marks[0]
  const whole = events.filter(({ ph }) => ph === 'X').map((event) => ({ ...event, end: event.ts + event.dur }))
  // An event that holds others comes ahead of them.
  const work = whole.filter((event) => event.pid === pid && event.tid === tid && event.name in PART).sort((a, b) => a.ts - b.ts || b.end - a.end)
  const raster = whole.filter((event) => event.pid === pid && event.name === 'RasterTask')
  const commits = work.filter(({ name }) => name === 'Commit')
  // Chromium starts a frame for every input, and gives it up when it finds that nothing looks different.
  const aborted = whole.filter(({ name }) => name === 'MainFrameAborted')

  const samples = []
  let unchanged = 0
  commits.forEach(({ ts: begin, end }, i) => {
    const after = commits[i - 1]?.end ?? 0
    const inputs = marks.filter(({ args }) => args.data.callTime > after && args.data.callTime <= end)
    if (inputs.length === 0) return
    if (aborted.some((event) => event.tid === tid && event.ts >= begin && event.ts < end)) return void unchanged++

    const start = Math.min(...inputs.map(({ ts }) => ts))
    const parts = Object.fromEntries(PARTS.map((part) => [part, 0]))
    const running = work.filter((event) => event.end > after && event.ts < end)
    const first = running.find(({ name, end: over }) => name === 'EventDispatch' && over > start)?.ts ?? start
    parts.delay = Math.max(0, first - start)
    // From one change of what is running to the next, the innermost event gets the time.
    const open = []
    let now = Math.max(first, start)
    const upTo = (time) => {
      const until = Math.min(Math.max(time, now), end)
      parts[open.length ? PART[open.at(-1).name] : 'other'] += until - now
      now = until
    }
    for (const event of running) {
      while (open.length && open.at(-1).end <= event.ts) {
        upTo(open.at(-1).end)
        open.pop()
      }
      upTo(event.ts)
      open.push(event)
    }
    while (open.length) {
      upTo(open.at(-1).end)
      open.pop()
    }

    const types = new Set(inputs.map(({ name }) => name.slice('input:'.length)))
    const next = commits[i + 1]?.end ?? Infinity
    samples.push({
      kind: KINDS.find(([type]) => types.has(type))[1],
      total: (end - start) / 1000,
      answer: (end - first) / 1000,
      ...Object.fromEntries(PARTS.map((part) => [part, parts[part] / 1000])),
      raster: raster.filter(({ ts }) => ts > end && ts < next).reduce((sum, { dur }) => sum + dur, 0) / 1000,
    })
  })
  return { samples, unchanged }
}

/** The control that the figure's first gesture is made on: the first one, as Reset finds it, or the one called `name`. */
async function controlOf(figure, name) {
  const controls = figure.locator('[role=slider], input, button:not(.figure-reset, .figure-reset-plain, [disabled])')
  if (!name) return controls.first()
  for (const control of await controls.all()) {
    const own = await control.evaluate((it) => it.ariaLabel ?? it.labels?.[0]?.textContent ?? it.textContent)
    if (own.trim() === name) return control
  }
  throw new Error(`The figure has no control called "${name}"`)
}

/** Loads the page, makes the gesture once from beginning to end, and returns the time of each input in it. */
export async function measure(browser, address, number, { on, inputs = 40, trace } = {}) {
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: { width: 360, height: 740 } })
  try {
    const page = await context.newPage()
    await page.goto(address, { waitUntil: 'networkidle' })
    const figure = page.locator(`#figure-${number}, .figure-bare`).first()
    await figure.scrollIntoViewIfNeeded()
    await page.locator('[data-figure][data-live]').filter({ has: figure }).waitFor()
    const control = await controlOf(figure, on)
    await control.evaluate((it) => it.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForTimeout(1000)
    // A mark that starts at the event's own timestamp puts that moment into the trace, on the trace's clock.
    await page.evaluate((types) => {
      for (const type of types)
        addEventListener(type, ({ timeStamp }) => performance.mark(`input:${type}`, { startTime: timeStamp }), { capture: true, passive: true })
    }, KINDS.map(([type]) => type))
    const box = await control.boundingBox()
    const drags = await control.evaluate((it) => it.matches('[role=slider], [type=range]'))
    const kind = await control.evaluate((it) => `${it.localName}[${it.type ? `type=${it.type}` : 'role=slider'}]`)

    const client = await context.newCDPSession(page)
    const touch = async (type, point) => {
      await client.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
      await page.waitForTimeout(PAUSE)
    }
    await client.send('Emulation.setCPUThrottlingRate', { rate: SLOWED })
    await browser.startTracing(page, { categories: ['devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'cc', 'benchmark'] })

    if (drags) {
      const isRange = kind.startsWith('input')
      const EDGE = isRange ? 11 : 24
      const area = isRange ? box : await figure.locator('.stage-layout:visible').boundingBox()
      const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      const by = { ...STEP }
      if (isRange) {
        const [value, min, max, step] = await control.evaluate((it) => [it.value, it.min || 0, it.max || 100, it.step || 1].map(Number))
        const run = (box.width - 24) / (max - min)
        at.x = box.x + 12 + run * (value - min)
        // Far enough for a new value every time.
        by.x = Math.max(by.x, run * step)
      }
      await touch('touchStart', at)
      // Back and forth inside the stage or along the slider.
      const way = { x: 1, y: isRange ? 0 : 1 }
      for (let i = 0; i < inputs; i++) {
        for (const [axis, size] of [['x', 'width'], ['y', 'height']]) {
          const goal = at[axis] + way[axis] * by[axis]
          if (way[axis] && (goal < area[axis] + EDGE || goal > area[axis] + area[size] - EDGE)) way[axis] *= -1
          at[axis] += way[axis] * by[axis]
        }
        await touch('touchMove', at)
      }
      await touch('touchEnd')
    } else {
      // Every control of the same kind that is in the window, in turn, over and over.
      const alike = on ? [control] : await figure.locator(`${kind}:not(.figure-reset, .figure-reset-plain, [disabled])`).all()
      const boxes = (await Promise.all(alike.map((one) => one.boundingBox()))).filter((one) => one && one.y > 0 && one.y + one.height < 740)
      for (let i = 0; i < inputs; i++) {
        const { x, y, width, height } = boxes[i % boxes.length]
        await touch('touchStart', { x: x + width / 2, y: y + height / 2 })
        await touch('touchEnd')
        await page.waitForTimeout(PAUSE)
      }
    }
    const recorded = await browser.stopTracing()
    if (trace) writeFileSync(trace, recorded)
    return samplesOf(JSON.parse(recorded.toString()).traceEvents)
  } finally {
    await context.close()
  }
}

export function quantile(numbers, share) {
  const sorted = numbers.toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? NaN
}

/** How busy the whole machine is between two calls, in per cent, this measurement included. */
export function watchLoad() {
  const read = () => cpus().map(({ times }) => [times.idle, Object.values(times).reduce((sum, time) => sum + time)])
  const before = read()
  return () => {
    const [idle, all] = read().reduce(([i, a], [idle, all], n) => [i + idle - before[n][0], a + all - before[n][1]], [0, 0])
    return Math.round(100 * (1 - idle / all))
  }
}

const ms = (value) => (Number.isNaN(value) ? '-' : value.toFixed(1)).padStart(7)

function print(title, runs) {
  const all = runs.flatMap(({ samples }) => samples)
  const main = all.some(({ kind }) => kind === 'move') ? 'move' : 'tap'
  const samples = all.filter(({ kind }) => kind === main)
  const unchanged = runs.reduce((sum, run) => sum + run.unchanged, 0)
  console.log(`\n${title}\n${samples.length} ${main}s in ${runs.length} loads, and ${unchanged} inputs that changed nothing on the page`)
  console.log(`${''.padEnd(11)} median    p95  worst   ms`)
  for (const part of ['total', ...PARTS, 'answer', 'raster']) {
    const times = samples.map((sample) => sample[part])
    console.log(part.padEnd(10) + [0.5, 0.95, 1].map((share) => ms(quantile(times, share))).join(''))
  }
  const typical = (kind, pick) => ms(quantile(runs.flatMap((run) => pick(run.samples.filter((one) => one.kind === kind))).map(({ total }) => total), 0.5)).trim()
  console.log(
    `median of the first ${main} after loading ${typical(main, (list) => list.slice(0, 1))}, of the second ${typical(main, (list) => list.slice(1, 2))}` +
      `, of a finger coming down ${typical('press', (list) => list)}${main === 'move' ? `, of letting go ${typical('release', (list) => list)}` : ''}`,
  )
}

if (isMain(import.meta)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { on: { type: 'string' }, against: { type: 'string' }, loads: { type: 'string', default: '3' }, inputs: { type: 'string', default: '40' }, trace: { type: 'string' } },
  })
  const [path, number] = positionals
  if (!path || !number) {
    console.error('Usage: npm run paint -- <page> <figure> [--on <name>] [--against <page>] [--loads <n>] [--inputs <n>] [--trace <file>]')
    process.exit(1)
  }
  const pages = [path, ...(values.against ? [values.against] : [])]
  const server = pages.every((page) => page.startsWith('http')) ? null : await serve(0)
  const browser = await chromium.launch()
  const loadOf = watchLoad()
  const runs = pages.map(() => [])
  try {
    // Turn and turn about, because the machine is never as busy in one minute as in the next.
    for (let i = 0; i < Number(values.loads); i++)
      for (const [n, page] of pages.entries()) {
        const address = page.startsWith('http') ? page : `http://127.0.0.1:${server.address().port}/${page}`
        runs[n].push(await measure(browser, address, number, { on: values.on, inputs: Number(values.inputs), trace: values.trace }))
      }
  } finally {
    await browser.close()
    server?.close()
  }
  pages.forEach((page, n) => print(`${page} figure ${number}`, runs[n]))
  console.log(`\nThe machine was ${loadOf()}% busy.`)
}
