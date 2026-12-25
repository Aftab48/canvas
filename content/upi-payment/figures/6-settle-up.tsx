'use client'

import { useReducer, useRef } from 'react'
import { Figure } from '@/kit/Figure'
import { list, percent, plural, rupees } from '@/kit/format'
import { snapTo } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { tokenMs, useClock } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import {
  cancelled,
  DAY_LENGTH,
  DAY_STEP,
  dayPlace,
  dueOf,
  payersOf,
  sentBy,
  settleCaption,
  settleVerdict,
  type BankId,
  type DayState,
} from '@/lib/upi'
import { upiPaymentFigure6 as words } from '@/strings/en'
import { Bars, DAY, DayScale, LedgerWords, placeOf, PLACES, timeAt, WHOLE } from './ledger'

interface State {
  /** Minutes since the day began, from 0 to 1440 in steps of ten. */
  passed: number
  now: DayState
  /** How many times a button has done its work, so that the same outcome is read out again. */
  outcomes: number
}

type Action =
  /** The clock has got this far. */
  | { type: 'tick'; passed: number }
  /** The clock has run out, or the figure has left the screen. */
  | { type: 'stop' }
  /** The reader has moved the handle here. */
  | { type: 'move'; passed: number }
  | { type: 'settle' }
  | { type: 'reset' }

const START: State = { passed: DAY_LENGTH, now: 'sent', outcomes: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'tick':
      return action.passed === state.passed && state.now === 'sending' ? state : { ...state, passed: action.passed, now: 'sending' }
    case 'stop':
      return { ...state, now: 'sent', outcomes: state.outcomes + 1 }
    case 'move':
      // To take hold of the handle isn't to move it, and between two of its places nothing changes.
      return action.passed === state.passed && state.now !== 'sending' ? state : { ...state, passed: action.passed, now: 'sent' }
    case 'settle':
      return { ...state, now: 'settled', outcomes: state.outcomes + 1 }
    case 'reset':
      return START
  }
}

/** How long the day takes to go by, in trips of a token. */
const TRIPS = 4

const payments = (count: number) => plural(count, words.payments[0]!, words.payments[1]!)
const from = (paise: number, bank: BankId) => words.from(rupees(paise), words.banks[bank])

const CAPTIONS = {
  day: words.caption.day(rupees(WHOLE.grossPaise), payments(WHOLE.counted), percent(cancelled(WHOLE))),
  empty: words.caption.empty(timeAt(0)),
  sending: words.caption.sending,
}

function captionOf({ passed, now }: State, sent: typeof WHOLE) {
  const key = settleCaption(sent, DAY.length, now)
  switch (key) {
    case 'soFar':
      return words.caption.soFar(timeAt(passed), payments(sent.counted))
    case 'settled':
    case 'settledSoFar': {
      const payers = payersOf(sent)
      return words.caption[key](list(payers.map(({ bank, netPaise }) => from(-netPaise, bank))), payers.length, payments(sent.counted))
    }
    default:
      return CAPTIONS[key]
  }
}

const CAPTION_ROOM = [CAPTIONS.day, captionOf({ ...START, now: 'settled' }, WHOLE)]

export default function SettleUp() {
  const [state, dispatch] = useReducer(reduce, START)
  const { passed, now, outcomes } = state
  const figure = useRef<HTMLElement>(null)
  const length = useRef(1)
  const clock = useClock(
    figure,
    (elapsed) => dispatch({ type: 'tick', passed: snapTo((elapsed / length.current) * DAY_LENGTH, DAY_STEP) }),
    () => dispatch({ type: 'stop' }),
  )
  const sent = sentBy(DAY, passed)
  const isSettled = now === 'settled'

  const verdict = (isSpoken: boolean) =>
    words.verdict[settleVerdict(sent, now)](rupees(sent.grossPaise, isSpoken), rupees(sent.movedPaise, isSpoken))
  const place = words.time.at[dayPlace(passed)](timeAt(passed), payments(sent.counted))
  const spokenRows = list(
    sent.banks.map((bank) =>
      isSettled
        ? words.row.settled(words.banks[bank.bank], words.due[dueOf(bank)](rupees(Math.abs(bank.netPaise), true)))
        : words.row.sent(words.banks[bank.bank], rupees(bank.sentPaise, true), rupees(bank.receivedPaise, true)),
    ),
  )

  return (
    <Figure
      ref={figure}
      number={6}
      title={words.title}
      caption={captionOf(state, sent)}
      captionRoom={CAPTION_ROOM}
      say={isSettled ? `${verdict(true)}. ${spokenRows}.` : undefined}
      sayKey={outcomes}
      hold={now === 'sending'}
      description={words.description(place, spokenRows, isSettled)}
      onReset={() => {
        clock.stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        // Without this the row is as tall as the readouts beside it, and so are its buttons.
        <div className="buttons" style={{ placeSelf: 'start' }}>
          <button
            type="button"
            disabled={!sent.counted}
            onClick={() => {
              clock.stop()
              dispatch({ type: 'settle' })
            }}
          >
            {words.settle}
          </button>
          <button
            type="button"
            onClick={() => {
              length.current = TRIPS * tokenMs('--t-travel') || 1
              dispatch({ type: 'tick', passed: 0 })
              clock.start(length.current)
            }}
          >
            {words.send}
          </button>
        </div>
      }
      readouts={
        <>
          <Readout
            value={verdict(false)}
            spoken={verdict(true)}
            tone={isSettled ? 'pass' : undefined}
            room={words.verdict.owed(rupees(WHOLE.grossPaise))}
          />
          <Readout label={words.readouts.payments} value={sent.counted} room={String(WHOLE.counted)} />
          <Readout
            label={words.readouts.sent}
            value={rupees(sent.grossPaise)}
            spoken={rupees(sent.grossPaise, true)}
            room={rupees(WHOLE.grossPaise)}
          />
          <Readout
            label={words.readouts.moved}
            value={isSettled ? rupees(sent.movedPaise) : words.readouts.notYet}
            spoken={isSettled ? rupees(sent.movedPaise, true) : undefined}
            room={words.readouts.notYet}
          />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      note={words.note}
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 384 }}
        art={({ name }) => (
          <>
            <DayScale name={name} passed={passed} counted={sent.counted} />
            <Bars name={name} banks={sent.banks} isSettled={isSettled} atOnce={now === 'sending'} />
          </>
        )}
        marks={(layout) => {
          const places = PLACES[layout.name]
          const { scale, knob } = places
          return (
            <>
              <LedgerWords layout={layout} passed={passed} banks={sent.banks} isSettled={isSettled} words={words} />
              <Handle
                name={words.time.name}
                value={place}
                at={{ x: placeOf(places, passed), y: knob }}
                move={{
                  kind: 'line',
                  axis: 'x',
                  step: ((scale.to - scale.from) * DAY_STEP) / DAY_LENGTH,
                  from: scale.from,
                  to: scale.to,
                  snap: true,
                }}
                catches={{ x: scale.from, y: scale.y - scale.tallest, width: scale.to - scale.from, height: knob + 12 - scale.y + scale.tallest }}
                onMove={(to) => {
                  clock.stop()
                  dispatch({ type: 'move', passed: snapTo(((to.x - scale.from) / (scale.to - scale.from)) * DAY_LENGTH, DAY_STEP) })
                }}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
