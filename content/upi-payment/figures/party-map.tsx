import { memo, type ReactNode } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Callout } from '@/kit/Callout'
import { fmt, rupees } from '@/kit/format'
import { degrees, pathOf, type Layout, type Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Cross } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Phone } from '@/kit/objects/Phone'
import { ACTORS, changeOf, SAMPLE_PAYMENT, type Actor, type Shown, type Snapshot } from '@/lib/upi'
import type { upiPaymentFigure1 } from '@/strings/en'
import { AddressBook, Bank, Finger, SmallBank, Speaker, Switch } from './objects'
import { LINES, type Line, type Places } from './places'

const STRIPS = ['yourChangePaise', 'shopChangePaise'] as const

interface MapProps {
  places: Places
  /** What the phone, the shop and the two accounts show. A figure passes the state after the last hop that has arrived. */
  now: Pick<Snapshot, Shown>
  /** The one of those four that the last hop changed. It is yellow. */
  fresh?: Shown
  /** Without the strips under the two banks. */
  noStrips?: boolean
}

interface ArtProps extends MapProps {
  /** Lines that the figure draws itself just now, as routes. The thin line under one would fill the gaps in its chain. */
  used?: readonly Line[]
  /** The party whose line the hand on the switch points along. Without one it is idle. */
  dealingWith?: Line | null
  /** Turns that hand at once. For a replay, whose hops can be shorter than the turn. */
  atOnce?: boolean
  /** Stands inside the switch in place of its dial. */
  hub?: ReactNode
}

/** In `art`: the six parties of a payment, the shop, and the lines between them. */
export function PartyMap({ places, now, fresh, noStrips, used = [], dealingWith, atOnce, hub }: ArtProps) {
  const { scale, parties, lines } = places
  const way = (one: Shown) => (one === fresh ? 'live' : 'subject')
  return (
    <>
      <path className="line-context" d={LINES.filter((line) => !used.includes(line)).map((line) => pathOf(lines[line])).join('')} />
      <Fixed places={places} />
      <Phone {...parties.app} width={56 * scale} way={way('appShows')} />
      <Speaker
        {...places.speaker}
        scale={scale}
        way={way('shopShows')}
        sounds={now.shopShows === 'paid'}
        blank={now.shopShows === 'pending' || now.shopShows === 'failed'}
      />
      {hub ? (
        <Switch {...parties.switch} scale={scale}>
          {hub}
        </Switch>
      ) : (
        <Dial at={parties.switch} scale={scale} towards={dealingWith && lines[dealingWith][1]} atOnce={atOnce} />
      )}
      {!noStrips &&
        STRIPS.map((strip) => (
          <rect
            key={strip}
            className={strip === fresh ? 'live' : now[strip] === null ? 'solid line-past' : 'solid line-detail'}
            x={fmt(places[strip].x - 28 * scale)}
            y={places[strip].y - 10 * scale}
            width={fmt(56 * scale)}
            height={20 * scale}
          />
        ))}
    </>
  )
}

/** The parts of the map that never change, so that React can skip them at every step and drag. */
const Fixed = memo(function Fixed({ places: { scale, parties, smallBank, book } }: { places: Places }) {
  return (
    <>
      <Finger {...parties.you} scale={scale} />
      <SmallBank {...smallBank} scale={scale} />
      <Bank {...parties.yourBank} scale={scale} />
      <Bank {...parties.theirBank} scale={scale} />
      <Bank {...parties.shopApp} scale={scale} />
      <AddressBook {...book} scale={scale} />
    </>
  )
})

/** The switch, whose hand turns to the line it is using. */
function Dial({ at, scale, towards, atOnce }: { at: Point; scale: number; towards?: Point | null; atOnce?: boolean }) {
  // From 0 to 360, so that the hand never crosses the right-hand side. An angle that isn't a number has no turn to make.
  const { hand } = useSettled({ hand: towards ? (degrees(at, towards) + 360) % 360 : NaN }, atOnce)
  return <Switch {...at} scale={scale} hand={towards ? hand : null} />
}

export interface WordsProps extends MapProps {
  layout: Layout
  words: (typeof upiPaymentFigure1)['map']
  /** On the phone, in place of the words for what it shows. */
  screen?: string
}

/** What the phone says in each state. A description can print it too, on one line. */
export const screensOf = (words: WordsProps['words']) => words.screen(SAMPLE_PAYMENT.shopName, rupees(SAMPLE_PAYMENT.amountPaise))

/** In `marks`: the numbers and the names of the parties, and the words on the phone, the shop and the strips. */
export function PartyWords({ layout, places, now, fresh, noStrips, words, screen = screensOf(words)[now.appShows] }: WordsProps) {
  const ink = (one: Shown) => (one === fresh ? 'on-signal' : '')
  const grille = { x: places.speaker.x, y: places.speaker.y + 5 * places.scale }
  return (
    <>
      <Names layout={layout} places={places} words={words} />
      <Label at={places.screen} bare className={ink('appShows')}>
        {screen}
      </Label>
      {now.shopShows === 'failed' && <Cross at={grille} />}
      {now.shopShows === 'pending' && (
        <Label at={grille} bare className={ink('shopShows')}>
          {words.strip.unknown()}
        </Label>
      )}
      {!noStrips &&
        STRIPS.map((strip) => (
          <Label key={strip} at={places[strip]} bare className={ink(strip)}>
            {words.strip[changeOf(now[strip])](rupees(now[strip] ?? 0))}
          </Label>
        ))}
    </>
  )
}

const Names = memo(function Names({ layout, places, words }: Pick<WordsProps, 'layout' | 'places' | 'words'>) {
  return (
    <>
      {ACTORS.map((actor, i) => {
        const { at, to } = places.names[i]!
        return layout.name === 'narrow' ? (
          <Callout key={actor} n={i + 1} at={at} to={to} />
        ) : (
          <Label key={actor} at={at}>
            <Balloon n={i + 1} /> {words.parties[actor]}
          </Label>
        )
      })}
      <Label at={places.shop}>{words.shop[layout.name]}</Label>
      <Label at={places.book} dx={1} bare>
        @
      </Label>
    </>
  )
})

/** In `marks`: what the sender of a hop says, with the sender's number in front. */
export const Saying = ({ at, from, children }: { at: Point; from: Actor; children: string }) => (
  <Label at={at} large>
    <Balloon n={ACTORS.indexOf(from) + 1} /> {children}
  </Label>
)

/** For the key under the narrow drawing: the names of balloons 1 to 6. */
export const partyKey = (parties: Record<Actor, string>) => ACTORS.map((actor, i) => ({ mark: i + 1, text: parties[actor] }))
