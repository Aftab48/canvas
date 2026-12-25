'use client'

import { ShareCard, type CardWords } from '@/app/_shell/ShareCard'
import type { Point } from '@/kit/geometry'
import { Mark } from '@/kit/Mark'
import { Envelope } from '@/kit/objects/Envelope'
import { Route } from '@/kit/Route'
import { after, changedBetween, run, SAMPLE_PAYMENT, sayingOf } from '@/lib/upi'
import { upiPaymentFigure1 } from '@/strings/en'
import { PartyMap, PartyWords, Saying } from './figures/party-map'
import { lineOf, partyPlaces, routeOf, type Places } from './figures/places'

/** The things on the wide map are drawn at about half their size, and stand further apart, to fill the card. */
const SIZE = 0.53
const ACROSS = 0.68
const DOWN = 83

/** Where a point of the wide map comes on the card. One that belongs to a party keeps its place beside that party. */
const put = ({ x, y }: Point, { x: party } = { x }): Point => ({ x: ACROSS * party + SIZE * (x - party), y: SIZE * y + DOWN })

const { wide } = partyPlaces(0)
const { parties, lines } = wide
const PLACES: Places = {
  ...wide,
  scale: SIZE * wide.scale,
  parties: {
    you: put(parties.you),
    app: put(parties.app),
    switch: put(parties.switch),
    yourBank: put(parties.yourBank),
    theirBank: put(parties.theirBank),
    shopApp: put(parties.shopApp),
  },
  screen: put(wide.screen),
  smallBank: put(wide.smallBank, parties.app),
  book: put(wide.book, parties.shopApp),
  speaker: put(wide.speaker),
  yourChangePaise: put(wide.yourChangePaise),
  shopChangePaise: put(wide.shopChangePaise),
  lines: {
    you: [put(lines.you[0], parties.you), put(lines.you[1], parties.app)],
    app: [put(lines.app[0], parties.app), put(lines.app[1], parties.switch)],
    shopApp: [put(lines.shopApp[0], parties.shopApp), put(lines.shopApp[1], parties.switch)],
    yourBank: [put(lines.yourBank[0], parties.yourBank), put(lines.yourBank[1], parties.switch)],
    theirBank: [put(lines.theirBank[0], parties.theirBank), put(lines.theirBank[1], parties.switch)],
  },
  names: wide.names.map(({ at }) => ({ at: put(at) })),
  shop: put(wide.shop),
  says: put(wide.says),
}

const PAYMENT = run(SAMPLE_PAYMENT)
/** Step 11: your bank has taken the money out and tells the switch. */
const AT = PAYMENT.steps.findIndex(({ id }) => id === 'debitReply')
const hop = PAYMENT.steps[AT]!
const now = after(PAYMENT, AT)
const map = { places: PLACES, now, fresh: changedBetween(after(PAYMENT, AT - 1), now)[0] }
const width = 24 * PLACES.scale

/** Figure 1 at step 11, not at rest, where nothing has been sent and the map stands empty. */
export default function Share(words: CardWords) {
  return (
    <ShareCard
      {...words}
      titleWidth={544}
      art={() => <PartyMap {...map} used={[lineOf(hop)]} dealingWith={lineOf(hop)} />}
      marks={(layout) => (
        <>
          <Route points={routeOf(PLACES, hop)} progress={0.6}>
            <Mark width={width} height={(width * 2) / 3} units>
              <Envelope width={width} way="live" />
            </Mark>
          </Route>
          <PartyWords layout={layout} {...map} words={upiPaymentFigure1.map} />
          <Saying at={PLACES.says} from={hop.from}>
            {upiPaymentFigure1.map.says[sayingOf(hop)]}
          </Saying>
        </>
      )}
    />
  )
}
