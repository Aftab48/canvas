'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { count } from '@/kit/format'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { byteFates, characterOf, corruptCaption, repairLimit, sendCorrupted, type RepairOutcome } from '@/lib/qr'
import { qrCodeFigure4 as words } from '@/strings/en'
import { ByteBoxes, ByteMarks, PLACES } from './bytes'

/** With this seed the "1" turns into an "I" and the "B" into a "W", which people misread too. */
const SEED = 5
const MOST_CHECKS = 8
const LETTERS = words.message.length

interface State {
  checks: number
  /** The bytes the reader has corrupted. A block with fewer check bytes keeps the damage that it has no room for. */
  wrong: ReadonlySet<number>
  /** The byte that the last action was on. */
  tapped: number | null
  /** The fewest check bytes since the reader took up the slider, or null. Any above that are new. */
  before: number | null
}

type Action = { type: 'tap'; byte: number } | { type: 'checks'; count: number } | { type: 'reset' }

const START: State = { checks: 4, wrong: new Set([5, 7]), tapped: null, before: null }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'checks')
    return { ...state, checks: action.count, tapped: null, before: Math.min(state.before ?? state.checks, action.count) }
  const wrong = new Set(state.wrong)
  if (!wrong.delete(action.byte)) wrong.add(action.byte)
  return { ...state, wrong, tapped: action.byte, before: null }
}

const TONES: Partial<Record<RepairOutcome, 'pass' | 'fault'>> = {
  repaired: 'pass',
  'beyond-repair': 'fault',
  'wrong-message': 'fault',
  unnoticed: 'fault',
}

function captionOf({ wrong, result: { limit }, outcome }: ReturnType<typeof sendCorrupted>, checks: number) {
  const { caption, areWrong } = words
  const key = corruptCaption(outcome, wrong.length, checks)
  const opening = count(wrong.length, ...areWrong)
  switch (key) {
    case 'exact':
    case 'odd':
      return caption[key](opening, checks, wrong.length === 1)
    case 'spare':
    case 'beyond':
      return caption[key](opening, checks, limit)
    default:
      return caption[key]
  }
}

/** A message for somebody who hears it, with the number of each byte that stands for no character. */
const spell = (bytes: Uint8Array) =>
  Array.from(bytes.subarray(0, LETTERS), (byte) => characterOf(byte) ?? ` ${byte} `).join('').trim()

function nameOf(value: number, isCheck: boolean) {
  const character = characterOf(value)
  if (isCheck) return words.what.check
  return character === null ? words.what.unprintable : words.what.character(character)
}

export default function CorruptAByte() {
  const [{ checks, wrong: corrupted, tapped, before }, dispatch] = useReducer(reduce, START)
  const sent = sendCorrupted(words.message, checks, corrupted, SEED)
  const { block, wrong, received, result, outcome } = sent
  const { limit } = result
  const verdict = words.verdict[outcome]
  const picture = {
    bytes: Array.from(received, (value, i) => ({
      value,
      isCheck: i >= LETTERS,
      isWrong: wrong.includes(i),
      isLive: i === tapped || (before !== null && i >= LETTERS + before),
    })),
    repairs: Array.from({ length: limit }, (_, i) => ({
      isUsed: i < result.changed.length,
      isLive: before !== null && i >= repairLimit(before),
    })),
    after: byteFates(block, result)
      .slice(0, LETTERS)
      .map((fate, i) => ({ value: result.bytes[i]!, fate })),
    isLost: outcome === 'beyond-repair',
  }

  return (
    <Figure
      number={4}
      title={words.title}
      caption={captionOf(sent, checks)}
      captionRoom={[words.caption.oneCheck, words.caption.odd(count(3, ...words.areWrong), 7, false)]}
      sayCaption
      description={words.description(spell(received), checks, limit, spell(result.bytes), verdict)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Slider
          label={words.slider}
          value={checks}
          min={0}
          max={MOST_CHECKS}
          onChange={(value) => dispatch({ type: 'checks', count: value })}
        />
      }
      readouts={
        <>
          <Readout value={verdict} tone={TONES[outcome]} room={words.verdict.unnoticed} />
          <Readout
            label={words.readouts.wrong}
            value={words.readouts.of(wrong.length, block.length)}
            room={words.readouts.of(LETTERS + MOST_CHECKS, LETTERS + MOST_CHECKS)}
          />
          <Readout label={words.readouts.limit} value={limit} />
        </>
      }
    >
      <Stage
        wide={{ height: PLACES.wide.height }}
        narrow={{ height: PLACES.narrow.height }}
        art={(layout) => <ByteBoxes layout={layout} {...picture} />}
        marks={(layout) => (
          <ByteMarks
            layout={layout}
            {...picture}
            words={words.rows}
            nameOf={({ value, isCheck, isWrong }, i) => words.byte(i + 1, block.length, nameOf(value, isCheck), value, isWrong)}
            onTap={(byte) => dispatch({ type: 'tap', byte })}
          />
        )}
      />
    </Figure>
  )
}
