'use client'

import { memo, useReducer } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Figure } from '@/kit/Figure'
import { list } from '@/kit/format'
import type { Layout } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import * as blood from '@/lib/blood'
import { bloodDonorFigure5 as words } from '@/strings/en'
import { People, ringPath } from './map'

const DONORS = blood.makeDonors()
const { now } = blood.CLOCK

interface State {
  on: readonly blood.Rule[]
  /** The rule whose switch the reader moved last. */
  last: blood.Rule | null
}

type Action = { type: 'switch'; rule: blood.Rule } | { type: 'reset' }

const START: State = { on: blood.RULES, last: null }

function reduce({ on }: State, action: Action): State {
  if (action.type === 'reset') return START
  const { rule } = action
  return { on: blood.RULES.filter((one) => (one === rule ? !on.includes(one) : on.includes(one))), last: rule }
}

/** Common enough to fill the stage. Only six donors suit an O negative patient. */
const applied = (on: readonly blood.Rule[]) => blood.applyRules('O+', DONORS, { now, rules: on })

/** The first person, how many stand in a row and how far apart, and the size of a circle. */
const ROWS: Record<Layout['name'], { x: number; y: number; across: number; apart: number; ring: number }> = {
  narrow: { x: 26, y: 26, across: 12, apart: 28, ring: 10.03 },
  wide: { x: 15.6, y: 26, across: 19, apart: 47.15, ring: 14.48 },
}

/** People stand in the library's order and never move, so a reader can watch one place. */
const placeOf = (name: Layout['name'], i: number) => {
  const { x, y, across, apart } = ROWS[name]
  return { x: x + (i % across) * apart, y: y + Math.floor(i / across) * apart }
}

interface HeldProps {
  layout: Layout['name']
  /** Whose circle it stands in. */
  i: number
  number: number
  isBack: boolean
}

/** The number in one circle. A switch changes a few of the 47, and only those are drawn again. */
const Held = memo(function Held({ layout, i, number, isBack }: HeldProps) {
  return (
    <Label at={placeOf(layout, i)} bare soft={!isBack} className={isBack ? 'on-signal' : ''}>
      {number}
    </Label>
  )
})

/** What each rule asks. The limits are those Haemologix matches by. */
const ASKS: Record<blood.Rule, string> = {
  approved: words.key.approved,
  age: words.key.age(blood.LIMITS.minAge, blood.LIMITS.maxAge),
  weight: words.key.weight(blood.LIMITS.minWeightKg),
  gap: words.key.gap(blood.donationIntervalDays('MALE'), blood.donationIntervalDays('FEMALE')),
  haemoglobin: words.key.haemoglobin(blood.minHaemoglobin('MALE'), blood.minHaemoglobin('FEMALE')),
  tests: words.key.tests,
}

/**
 * As large as a balloon. Its box ends at the line the words stand on, as far below the top as a balloon's number does, so
 * that both kinds of mark and their words are level in one row.
 */
const KeyRing = ({ className }: { className: string }) => (
  <Mark width={18} height={14}>
    <path className={className} d={ringPath({ x: 0, y: 2 }, 7.8)} />
  </Mark>
)

const KEY = [
  ...blood.RULES.map((rule) => ({ mark: blood.ruleNumber(rule), text: ASKS[rule] })),
  { mark: <KeyRing className="solid" />, text: words.key.passes },
  { mark: <KeyRing className="solid line-past" />, text: words.key.stopped },
]

function captionOf({ on, last }: State, { eligible, donors, rules }: ReturnType<typeof applied>) {
  const key = blood.rulesCaption(on, last)
  switch (key) {
    case 'all-on':
      return words.caption[key](eligible, donors.length, blood.ruleNumber('gap'))
    case 'all-off':
      return words.caption[key](words.rules[last!], donors.length, rules.gap.breaks)
    case 'off':
      return words.caption[key](words.rules[last!], rules[last!].onlyThis, blood.ruleNumber(last!))
    case 'on':
      return words.caption[key](words.rules[last!], rules[last!].onlyThis)
  }
}

const LONGEST = captionOf(START, applied(START.on))

export default function ApplyTheRules() {
  const [state, dispatch] = useReducer(reduce, START)
  const { on, last } = state
  const result = applied(on)
  const { eligible, donors } = result
  const people = blood.standings(result, last, now)
  const stops = blood.firstStops(people).map(({ number, people }) => words.stops(number, people))

  return (
    <Figure
      number={5}
      title={words.title}
      caption={captionOf(state, result)}
      captionRoom={[LONGEST]}
      say={last ? words.say(words.switches[last], on.includes(last)) : undefined}
      description={words.description(donors.length, eligible, list(stops))}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div className="switches">
          {blood.RULES.map((rule) => (
            <Switch
              key={rule}
              label={
                <>
                  <Balloon n={blood.ruleNumber(rule)} /> {words.switches[rule]}
                </>
              }
              on={on.includes(rule)}
              onChange={() => dispatch({ type: 'switch', rule })}
            />
          ))}
        </div>
      }
      readouts={<Readout value={words.verdict(eligible, donors.length)} />}
      keyItems={KEY}
    >
      <Stage
        wide={{ height: 288 }}
        narrow={{ height: 304 }}
        art={({ name }) => {
          const { ring } = ROWS[name]
          const those = (state: blood.Standing['state']) =>
            people.flatMap((one, i) => (one.state === state ? [placeOf(name, i)] : []))
          return (
            <>
              <path className="solid" d={those('passes').map((at) => ringPath(at, ring)).join('')} />
              <People
                people={[
                  ...those('stopped').map((at) => ({ at, part: 'out' as const })),
                  ...those('back').map((at) => ({ at, part: 'found' as const })),
                ]}
                ring={ring}
                disc={ring}
              />
            </>
          )
        }}
        marks={({ name }) =>
          people.map(
            ({ state, number }, i) =>
              state !== 'passes' && <Held key={i} layout={name} i={i} number={number} isBack={state === 'back'} />,
          )
        }
      />
    </Figure>
  )
}
