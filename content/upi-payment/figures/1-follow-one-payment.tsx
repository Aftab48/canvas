'use client'

import { useLayoutEffect, useReducer, useRef } from 'react'
import { Figure } from '@/kit/Figure'
import { rupees } from '@/kit/format'
import { Mark } from '@/kit/Mark'
import { useClock, useReducedMotion } from '@/kit/motion'
import { Envelope } from '@/kit/objects/Envelope'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import {
  after,
  changedBetween,
  changeOf,
  followCaption,
  followVerdict,
  messagesBy,
  officialName,
  run,
  SAMPLE_PAYMENT,
  sayingOf,
  stepAt,
} from '@/lib/upi'
import { upiPaymentFigure1 as words } from '@/strings/en'
import { PartyMap, partyKey, PartyWords, Saying, screensOf } from './party-map'
import { lineOf, LINES, partyPlaces, routeOf } from './places'

const PLACES = partyPlaces(32)

const PAYMENT = run(SAMPLE_PAYMENT)
const LAST = PAYMENT.steps.length - 1
const MESSAGES = messagesBy(PAYMENT, LAST)
const SCREENS = screensOf(words.map)
const CAPTIONS = words.caption({
  amount: rupees(SAMPLE_PAYMENT.amountPaise),
  messages: MESSAGES,
  address: SAMPLE_PAYMENT.shopAddress,
  shop: SAMPLE_PAYMENT.shopName,
})

interface State {
  /** The step on show, from 0, or -1 before the first. */
  at: number
  /** False while that step's hop is on its way. Until then the map shows the state from before it. */
  arrived: boolean
  replay: 'no' | 'running' | 'over'
  /** Goes up when a payment is sent while Play is on. It is the Stepper's key, because only a new Stepper stops Play. */
  halts: number
}

type Action =
  | { type: 'send'; isPlaying: boolean }
  | { type: 'step'; to: number }
  /** The replay has got this far. */
  | { type: 'tick'; at: number }
  /** The replay has run to its end. */
  | { type: 'over' }
  /** The hop on show is there, or the figure has left the screen. */
  | { type: 'arrive' }
  | { type: 'reset' }

const START: State = { at: -1, arrived: true, replay: 'no', halts: 0 }

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'send':
      return { at: 0, arrived: false, replay: 'running', halts: state.halts + Number(action.isPlaying) }
    case 'tick':
      return { ...state, at: action.at, arrived: false, replay: 'running' }
    case 'over':
      return { ...state, at: LAST, arrived: true, replay: 'over' }
    case 'arrive':
      return { ...state, arrived: true, replay: 'no' }
    case 'step':
      // Nothing travels on the way back, nor on a step that isn't a message.
      return { ...state, at: action.to, arrived: action.to < state.at || !PAYMENT.steps[action.to]?.message, replay: 'no' }
  }
}

/** How far along its line a message stands once it has arrived, so that the arrowhead shows in front of it. */
const SHORT = 0.6

const spoken = (paise: number | null) => words.map.change[changeOf(paise)](rupees(Math.abs(paise ?? 0), true))

export default function FollowOnePayment() {
  const [{ at, arrived, replay, halts }, dispatch] = useReducer(reduce, START)
  const isReduced = useReducedMotion()
  const figure = useRef<HTMLElement>(null)
  const envelope = useRef<(progress: number) => void>(null)
  const isPlaying = useRef(false)
  const clock = useClock(
    figure,
    (elapsed) => {
      const { index, progress } = stepAt(PAYMENT, elapsed)
      // The next line is drawn before anything moves along it.
      if (index !== at) dispatch({ type: 'tick', at: index })
      else envelope.current?.(progress)
    },
    (how) => dispatch({ type: how === 'over' ? 'over' : 'arrive' }),
  )
  const isReplaying = replay === 'running'
  // The driver has left the envelope at the end of the line before, and React doesn't know it.
  useLayoutEffect(() => {
    if (isReplaying) envelope.current?.(0)
  }, [isReplaying, at])

  const hop = PAYMENT.steps[at]
  const seen = arrived ? at : at - 1
  const now = after(PAYMENT, seen)
  const map = { now, fresh: seen < 0 ? undefined : changedBetween(after(PAYMENT, seen - 1), now)[0] }
  const verdict = followVerdict(now)
  const line = hop && lineOf(hop)
  /** With no motion to follow, a replay leaves the whole way drawn. */
  const isTraced = isReduced && replay === 'over'

  return (
    <Figure
      ref={figure}
      number={1}
      title={words.title}
      caption={CAPTIONS[followCaption(at, replay)]}
      captionRoom={[CAPTIONS.start, CAPTIONS.nameAsk, CAPTIONS.replayed]}
      sayCaption
      hold={!arrived}
      description={words.description(
        SCREENS[now.appShows].replace('\n', ' '),
        now.shopShows === 'paid',
        spoken(now.yourChangePaise),
        spoken(now.shopChangePaise),
      )}
      onReset={() => {
        clock.stop()
        dispatch({ type: 'reset' })
      }}
      controls={
        <>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'send', isPlaying: isPlaying.current })
              isPlaying.current = false
              clock.start(PAYMENT.illustrativeTotalMs)
            }}
          >
            {words.send}
          </button>
          <Stepper
            key={halts}
            count={PAYMENT.steps.length}
            step={at + 1}
            before={words.steps(PAYMENT.steps.length)}
            onStep={(step) => {
              clock.stop()
              dispatch({ type: 'step', to: step - 1 })
            }}
            onPlay={(isOn) => {
              isPlaying.current = isOn
              if (!isOn || !isReplaying) return
              clock.stop()
              dispatch({ type: 'arrive' })
            }}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={verdict === 'paid' ? 'pass' : undefined} room={words.verdict.taken} />
          <Readout
            label={words.readouts.messages}
            value={words.readouts.of(messagesBy(PAYMENT, at), MESSAGES)}
            room={words.readouts.of(MESSAGES, MESSAGES)}
          />
          <Readout
            label={words.readouts.name}
            value={words.readouts.names[officialName(hop)](hop?.message ?? '', hop?.type ?? '')}
            room={words.readouts.names.typed('RespPay', 'CREDIT')}
          />
        </>
      }
      keyWhen="narrow"
      keyItems={partyKey(words.map.parties)}
      note={words.map.stripNote}
    >
      <Stage
        wide={{ height: 408 }}
        narrow={{ height: 360 }}
        art={({ name }) => (
          <PartyMap
            places={PLACES[name]}
            {...map}
            used={isTraced ? LINES : line && [line]}
            dealingWith={line === 'you' ? null : line}
            atOnce={isReplaying}
          />
        )}
        marks={(layout) => {
          const places = PLACES[layout.name]
          const width = 24 * places.scale
          return (
            <>
              {/* What comes and goes stands last. A browser works out again everything that follows a new part. */}
              <PartyWords layout={layout} places={places} {...map} words={words.map} />
              {hop && (
                <Saying at={places.says} from={hop.from}>
                  {words.map.says[sayingOf(hop)]}
                </Saying>
              )}
              {isTraced && LINES.map((one) => <Route key={one} points={places.lines[one]} heads="both" />)}
              {hop && !isTraced && (
                <Route
                  points={routeOf(places, hop)}
                  run={arrived || isReplaying ? null : at}
                  driver={envelope}
                  progress={isReplaying ? 0 : SHORT}
                  onArrive={() => dispatch({ type: 'arrive' })}
                >
                  {hop.message && (
                    <Mark width={width} height={(width * 2) / 3} units>
                      <Envelope width={width} way="live" />
                    </Mark>
                  )}
                </Route>
              )}
            </>
          )
        }}
      />
    </Figure>
  )
}
