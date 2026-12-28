'use client'

import { useReducer } from 'react'
import { Figure } from '@/kit/Figure'
import { fmt, list, percent, thousands } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import * as blood from '@/lib/blood'
import { bloodDonorFigure4 as words } from '@/strings/en'
import { People } from './map'
import { GroupPicker, PersonMark } from './parts'

const CROWD = blood.makeCrowd()
const GROUPS = blood.BLOOD_GROUPS
/** How many of the crowd have each group. */
const COUNTS = blood.allocate(CROWD.length)

/** Places in rows, from the top left one. */
const grid = (places: number, row: number, { x, y }: Point, right: number, down: number) =>
  Array.from({ length: places }, (_, i) => ({ x: x + (i % row) * right, y: y + Math.floor(i / row) * down }))

/**
 * Where the crowd and the eight groups stand, and how large they are. A dash and its gap take 7 px, so a ring closes evenly
 * at 1.114 px of radius a dash. The wide ones do at both ends of their range: 10 dashes and 7 at 880 px, 7 and 5 at 620.
 */
const PLACES = {
  narrow: {
    crowd: grid(CROWD.length, 10, { x: 27, y: 18 }, 34, 34),
    person: { ring: 10.03, disc: 10 },
    groups: grid(GROUPS.length, GROUPS.length, { x: 24, y: 360 }, 44.5, 0),
    group: { ring: 5.57, disc: 6 },
  },
  wide: {
    crowd: grid(CROWD.length, 10, { x: 20, y: 20 }, 40, 40),
    person: { ring: 11.14, disc: 12 },
    groups: grid(GROUPS.length, 1, { x: 508, y: 39 }, 0, 46),
    group: { ring: 7.8, disc: 8 },
  },
}

/** Figure 1's bars stand on the same edge. */
const BAR = 640
/** How long one person is. */
const PERSON = 5.6

// The bars, and the names and counts of the groups, are the same for every patient, so they are made once.
const BARS = (
  <path
    d={PLACES.wide.groups
      .map(({ y }, i) => ({ y, length: fmt(COUNTS[GROUPS[i]!] * PERSON) }))
      .map(({ y, length }) => (length ? `M${BAR} ${y - 4}h${length}v8h${-length}z` : ''))
      .join('')}
  />
)
const NAMES = {
  narrow: GROUPS.flatMap((group, i) => {
    const at = PLACES.narrow.groups[i]!
    return [
      <Label key={group} at={at} dy={19} soft>
        {words.short(group)}
      </Label>,
      <Label key={`${group} count`} at={at} dy={35} strong>
        {COUNTS[group]}
      </Label>,
    ]
  }),
  wide: GROUPS.flatMap((group, i) => {
    const at = PLACES.wide.groups[i]!
    return [
      <Label key={group} at={at} dx={16} anchor="start" soft>
        {words.groups[group]}
      </Label>,
      <Label key={`${group} count`} at={{ x: BAR + COUNTS[group] * PERSON, y: at.y }} dx={COUNTS[group] && 6} anchor="start" strong>
        {COUNTS[group]}
      </Label>,
    ]
  }),
}

interface State {
  patient: blood.BloodGroup
}

type Action = { type: 'group'; group: blood.BloodGroup } | { type: 'reset' }

const START: State = { patient: 'O-' }

const reduce = (_: State, action: Action): State => (action.type === 'reset' ? START : { patient: action.group })

const resultFor = (patient: blood.BloodGroup) => ({
  ...blood.countCrowd(CROWD, patient),
  ...blood.crowdWords(CROWD, patient),
  givers: blood.donorsFor(patient),
})

const captionOf = (patient: blood.BloodGroup, { caption, count }: ReturnType<typeof resultFor>) =>
  words.caption[caption](count, words.groups[patient], blood.splitGroup(patient)[0])

/** The two widest captions. */
const LONGEST = (['O-', 'A+'] as const).map((patient) => captionOf(patient, resultFor(patient)))
const NOTE = words.note(Math.round(100 / blood.groupShare('AB-')), thousands(blood.DONOR_STUDY.donors))

const counted = (groups: readonly blood.BloodGroup[]) => list(groups.map((group) => `${words.groups[group]} ${COUNTS[group]}`))

/** In yellow whoever can give, and everyone else as a dashed ring. */
const drawnAs = (places: readonly Point[], canGive: (i: number) => boolean) =>
  places.map((at, i) => ({ at, part: canGive(i) ? ('found' as const) : ('out' as const) }))

export default function CountTheRareOnes() {
  const [{ patient }, dispatch] = useReducer(reduce, START)
  const result = resultFor(patient)
  const { canGive, count, verdict, givers } = result
  const others = GROUPS.filter((group) => !givers.includes(group))

  return (
    <Figure
      number={4}
      title={words.title}
      caption={captionOf(patient, result)}
      captionRoom={LONGEST}
      say={words.groups[patient]}
      description={words.description(CROWD.length, count, words.groups[patient], counted(givers), counted(others))}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <GroupPicker
          label={words.picker.patient}
          group={patient}
          onChange={(group) => dispatch({ type: 'group', group })}
          words={words.picker}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict](count, CROWD.length)} />
          <Readout label={words.readouts.share} value={percent(result.percent, 100, 1)} room={percent(1, 1, 1)} />
        </>
      }
      keyItems={(['found', 'out'] as const).map((part) => ({ mark: <PersonMark part={part} />, text: words.key[part] }))}
      note={NOTE}
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 408 }}
        art={({ name }) => {
          const { crowd, person, groups, group } = PLACES[name]
          return (
            <>
              <People {...person} people={drawnAs(crowd, (i) => canGive[i]!)} />
              <People {...group} people={drawnAs(groups, (i) => givers.includes(GROUPS[i]!))} />
              {name === 'wide' && BARS}
            </>
          )
        }}
        marks={({ name }) => NAMES[name]}
      />
    </Figure>
  )
}
