'use client'

import { Fragment, useReducer } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Figure } from '@/kit/Figure'
import { rupees } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Route } from '@/kit/Route'
import { Stage } from '@/kit/Stage'
import { ACTORS, lookUp, lookUpCaption, run, SAMPLE_PAYMENT, type Actor } from '@/lib/upi'
import { upiPaymentFigure3 as words } from '@/strings/en'
import { Lens } from './lens'
import { LOOK_UP_PLACES as PLACES, routeUnder } from './look-up-places'
import { PartyMap, partyKey, PartyWords } from './party-map'
import { lineOf, partyAt } from './places'

/** What stands in place of a value when no public document gives one: a dashed box round the words, in pixels as they are. */
const BOX = { width: 100, height: 18 }

/** The map as it stands when your phone has just been shown whose address it is. */
const MAP = { now: run(SAMPLE_PAYMENT).steps.find(({ id }) => id === 'nameReplyApp')!, noStrips: true }

const CAPTIONS = words.caption(rupees(SAMPLE_PAYMENT.amountPaise))
const { parties } = words.map

interface State {
  /** The party under the lens. */
  on: Actor
  /** False at rest, when the caption makes the whole point for a reader who never moves the lens. */
  isMoved: boolean
}

type Action = { type: 'look'; at: Actor } | { type: 'reset' }

const START: State = { on: 'app', isMoved: false }

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  // A drag reports the same party over and over.
  return action.at === state.on ? state : { on: action.at, isMoved: true }
}

export default function LookUpTheAddress() {
  const [{ on, isMoved }, dispatch] = useReducer(reduce, START)
  const { rows, toldBy } = lookUp(SAMPLE_PAYMENT, on)
  const line = toldBy && lineOf(toldBy)
  const card = rows.map(({ field, access, text }) => [words.card.fields[field], words.card.says[access](text)])
  const aloud = words.aloud(parties[on], card)

  return (
    <Figure
      number={3}
      title={words.title}
      caption={CAPTIONS[lookUpCaption(on, isMoved)]}
      captionRoom={[CAPTIONS.start, CAPTIONS.app, CAPTIONS.theirBank]}
      description={words.description(aloud, toldBy ? [parties[toldBy.from], parties[toldBy.to]] : undefined)}
      say={aloud}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={<Readout value={words.verdict[on]} room={words.verdict.shopApp} />}
      keyWhen="narrow"
      keyItems={partyKey(parties)}
    >
      <Stage
        wide={{ height: 424 }}
        narrow={{ height: 424 }}
        onTap={(point, { name }) => {
          const at = partyAt(PLACES[name], point)
          if (at) dispatch({ type: 'look', at })
        }}
        art={({ name }) => {
          const { left, right, rule, row } = PLACES[name].card
          return (
            <>
              <PartyMap places={PLACES[name]} {...MAP} used={line ? [line] : []} dealingWith={line === 'you' ? null : line} />
              <path className="line-detail" d={[0, 1, 2, 3].map((i) => `M${left} ${rule + i * row}H${right}`).join('')} />
            </>
          )
        }}
        marks={(layout) => {
          const places = PLACES[layout.name]
          const { left, value, head, rule, row } = places.card
          return (
            <>
              {toldBy && <Route points={routeUnder(places, toldBy, on)} />}
              <PartyWords layout={layout} places={places} {...MAP} words={words.map} />
              <Label at={{ x: left, y: head }} anchor="start" strong>
                <Balloon n={ACTORS.indexOf(on) + 1} /> {parties[on]}
              </Label>
              {rows.map(({ field, access }, i) => {
                const y = rule + (i + 0.5) * row
                const [name, says] = card[i]!
                const isOpen = access === 'unconfirmed'
                return (
                  <Fragment key={field}>
                    <Label at={{ x: left, y }} anchor="start" soft>
                      {name}
                    </Label>
                    {isOpen && (
                      <Mark at={{ x: value, y }} dx={BOX.width / 2} {...BOX}>
                        <rect className="solid line-past" x={-BOX.width / 2} y={-BOX.height / 2} {...BOX} />
                      </Mark>
                    )}
                    <Label at={{ x: value, y }} {...(isOpen ? { dx: BOX.width / 2, soft: true, bare: true } : { anchor: 'start' })}>
                      {says}
                    </Label>
                  </Fragment>
                )
              })}
              {/* Without this the page's line height lifts the lens two pixels off its point. */}
              <div style={{ display: 'contents', lineHeight: 0 }}>
                <Lens
                  layout={layout}
                  places={places}
                  on={on}
                  onLook={(at) => dispatch({ type: 'look', at })}
                  words={words.map}
                />
              </div>
            </>
          )
        }}
      />
    </Figure>
  )
}
