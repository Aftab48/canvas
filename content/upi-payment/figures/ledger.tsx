import { Fragment } from 'react'
import { Callout } from '@/kit/Callout'
import { clock, fmt, rupees } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { useSettled } from '@/kit/motion'
import {
  barsOf,
  closeOf,
  DAY_LENGTH,
  DAY_OPENS,
  dayOfPayments,
  dueOf,
  sentBy,
  SETTLEMENT_CYCLES,
  sinceOpening,
  type BankId,
  type BankPosition,
} from '@/lib/upi'
import type { upiPaymentFigure6 } from '@/strings/en'
import { Bank } from './objects'

// Figure 6's drawing: a day of payments on a scale, and under it what each bank's customers sent and received.

export const DAY = dayOfPayments()
export const WHOLE = sentBy(DAY, DAY_LENGTH)

interface Places {
  /** The scale of the day: its two ends, its height on the sheet, how far up the largest payment reaches, and the marks under it. */
  scale: { from: number; to: number; y: number; tallest: number; mark: number }
  /** The row of hours above it, and the middle of the handle below. */
  hours: number
  knob: number
  /** The first points at the line of a payment made at 22:16, the second at the mark at 05:00. */
  balloons: { at: Point; to: Point; area?: boolean }[]
  heads: number
  axis: { x: number; from: number; to: number }
  /** The top of each bank's row, which `name`, `bars` and `bank` count from. */
  rows: readonly number[]
  name: Point
  bars: { y: number; height: number; longest: number }
  /** Its picture, for which only the wide drawing has room. */
  bank?: Point
}

export const PLACES: Record<Layout['name'], Places> = {
  narrow: {
    scale: { from: 24, to: 336, y: 52, tallest: 28, mark: 7 },
    hours: 12,
    knob: 74,
    balloons: [
      { at: { x: 96, y: 32 }, to: { x: 40.5, y: 32 }, area: true },
      { at: { x: 89, y: 100 }, to: { x: 128, y: 61 } },
    ],
    heads: 100,
    axis: { x: 180, from: 92, to: 364 },
    rows: [112, 178, 244, 310],
    name: { x: 16, y: 10 },
    bars: { y: 22, height: 20, longest: 148 },
  },
  wide: {
    scale: { from: 32, to: 848, y: 62, tallest: 36, mark: 10 },
    hours: 14,
    knob: 86,
    balloons: [
      { at: { x: 200, y: 36 }, to: { x: 75.1, y: 36 }, area: true },
      { at: { x: 254, y: 124 }, to: { x: 304, y: 74 } },
    ],
    heads: 116,
    axis: { x: 480, from: 107, to: 394 },
    rows: [130, 198, 266, 334],
    name: { x: 76, y: 10 },
    bars: { y: 26, height: 26, longest: 330 },
    bank: { x: 40, y: 28 },
  },
}

/** Where on the scale it is once this many minutes of the day have passed. */
export const placeOf = ({ scale: { from, to } }: Places, passed: number) => from + ((to - from) * passed) / DAY_LENGTH

/** The time of day it is then. */
export const timeAt = (passed: number) => clock(DAY_OPENS + passed)

const LARGEST = Math.max(...DAY.map(({ paise }) => paise))

/** Each payment's line, in the order they are sent, and everything that never changes, drawn once for each layout. */
function sheetOf(places: Places) {
  const { scale, axis, rows, bank } = places
  const upright = (passed: number, length: number) => `M${fmt(placeOf(places, passed))} ${scale.y}v${fmt(length)}`
  // The square root keeps a payment of ₹10 in sight beside one of thousands.
  const lines = DAY.map(({ minute, paise }) =>
    upright(sinceOpening(minute), -4 - (scale.tallest - 4) * Math.sqrt(paise / LARGEST)),
  )
  const marks = SETTLEMENT_CYCLES.map((cycle) => upright(closeOf(cycle), scale.mark))
  return {
    lines,
    still: (
      <>
        <path className="line-context" d={lines.join('')} />
        <path d={`M${scale.from} ${scale.y}H${scale.to}${marks.join('')}`} />
        <path className="line-detail" d={`M${axis.x} ${axis.from}V${axis.to}`} />
        {bank && rows.map((top) => <Bank key={top} x={bank.x} y={top + bank.y} />)}
      </>
    ),
  }
}

const SHEETS = { narrow: sheetOf(PLACES.narrow), wide: sheetOf(PLACES.wide) }

/** In `art`: the scale of the day, with the payments up to the handle in ink and the later ones softer. */
export function DayScale({ name, passed, counted }: { name: Layout['name']; passed: number; counted: number }) {
  const { lines, still } = SHEETS[name]
  const { scale, knob } = PLACES[name]
  return (
    <>
      {still}
      <path className="line-detail" d={lines.slice(0, counted).join('')} />
      <path d={`M${fmt(placeOf(PLACES[name], passed))} ${scale.y - scale.tallest}V${knob}`} />
    </>
  )
}

/** The longest bar of the day, which sets how long all of them are drawn at any time. */
const LONGEST = Math.max(...WHOLE.banks.flatMap(({ sentPaise, receivedPaise }) => [sentPaise, receivedPaise]))

interface BarsProps {
  name: Layout['name']
  banks: readonly BankPosition<BankId>[]
  isSettled: boolean
  /** While a clock moves the day on, nothing settles into place by itself. */
  atOnce: boolean
}

/**
 * In `art`: two bars for each bank, what was sent to the left of the axis and what was received to the right. Settling
 * draws both in by the shorter one, and leaves a dashed line where they were.
 */
export function Bars({ name, banks, isSettled, atOnce }: BarsProps) {
  const {
    axis,
    rows,
    bars: { y, height, longest },
  } = PLACES[name]
  const lengths = banks.flatMap((bank) => {
    const { sent, received } = barsOf(bank, isSettled)
    return [
      [`${bank.bank} sent`, sent],
      [`${bank.bank} received`, received],
    ]
  })
  const shown = useSettled(Object.fromEntries(lengths) as Record<string, number>, atOnce)
  /** To the left of the axis for a length below zero. */
  const bar = (top: number, paise: number) =>
    paise ? `M${axis.x} ${top + y}h${fmt((longest * paise) / LONGEST)}v${height}H${axis.x}z` : ''
  return banks.map(({ bank, sentPaise, receivedPaise }, i) => (
    <g key={bank}>
      {isSettled && <path className="line-past" d={bar(rows[i]!, -sentPaise) + bar(rows[i]!, receivedPaise)} />}
      <path
        className={isSettled ? 'live' : 'solid'}
        d={bar(rows[i]!, -shown[`${bank} sent`]!) + bar(rows[i]!, shown[`${bank} received`]!)}
      />
    </g>
  ))
}

/** The hours printed over the scale. */
const HOURS = [0, DAY_LENGTH / 2, DAY_LENGTH]
/** How close one of them may come to the handle's own time, in CSS pixels from middle to middle, before it makes way. */
const CLASH = 40
/** From the axis to the words on either side, in CSS pixels, so that the paper behind them doesn't break the line. */
const BESIDE = 7

interface WordsProps {
  layout: Layout
  passed: number
  banks: readonly BankPosition<BankId>[]
  isSettled: boolean
  words: typeof upiPaymentFigure6
}

/** In `marks`: the hours and the time on the handle, the two balloons, and each bank's name and amounts. */
export function LedgerWords({ layout, passed, banks, isSettled, words }: WordsProps) {
  const places = PLACES[layout.name]
  const { hours, balloons, heads, axis, rows, name } = places
  const x = placeOf(places, passed)
  /** The words over a bar: at the axis, on the side where the bar is. */
  const beside = (side: 'sent' | 'received', y: number) =>
    side === 'sent'
      ? ({ at: { x: axis.x, y }, dx: -BESIDE, anchor: 'end' } as const)
      : ({ at: { x: axis.x, y }, dx: BESIDE, anchor: 'start' } as const)
  return (
    <>
      {HOURS.map((hour) => {
        const at = { x: placeOf(places, hour), y: hours }
        return (
          Math.abs(at.x - x) * layout.px >= CLASH && (
            <Label key={hour} at={at} soft>
              {timeAt(hour)}
            </Label>
          )
        )
      })}
      <Label at={{ x, y: hours }} strong>
        {timeAt(passed)}
      </Label>
      {balloons.map((balloon, i) => (
        <Callout key={i} n={i + 1} {...balloon} />
      ))}
      <Label {...beside('sent', heads)} soft>
        {words.sent}
      </Label>
      <Label {...beside('received', heads)} soft>
        {words.received}
      </Label>
      {banks.map((position, i) => {
        const { bank, sentPaise, receivedPaise, netPaise } = position
        const y = rows[i]! + name.y
        const due = dueOf(position)
        return (
          <Fragment key={bank}>
            <Label at={{ x: name.x, y }} anchor="start">
              {words.banks[bank]}
            </Label>
            {isSettled ? (
              <Label {...beside(due === 'gets' ? 'received' : 'sent', y)} strong>
                {words.due[due](rupees(Math.abs(netPaise)))}
              </Label>
            ) : (
              <>
                <Label {...beside('sent', y)} strong>
                  {rupees(sentPaise)}
                </Label>
                <Label {...beside('received', y)} strong>
                  {rupees(receivedPaise)}
                </Label>
              </>
            )}
          </Fragment>
        )
      })}
    </>
  )
}
