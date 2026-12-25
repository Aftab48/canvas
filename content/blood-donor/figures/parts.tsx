import { Choice } from '@/kit/Choice'
import { fmt } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { slug } from '@/kit/ids'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Over } from '@/kit/Stage'
import { HOSPITAL_RANGE, LETTERS, MAP, SIGNS, splitGroup, whereabouts, type BloodGroup, type Place } from '@/lib/blood'
import { inKm, onSheet, People, Pin, SHEETS, type Part } from './map'

/**
 * In km. Next to nobody lives under them, and they stay clear of the roads, of the circles round the city at 10, 35, 70 and
 * 100 km with the handles on them, and of the pin and its radius while the pin is in the middle of a place.
 */
const NAMES: Record<Place['id'], Point> = {
  city: { x: 42, y: 78.5 },
  'town-1': { x: 47, y: 30 },
  'town-2': { x: 91, y: 84 },
  'town-3': { x: 129, y: 36 },
}

/** In `marks`: the names of the city and the towns. No paper behind them, because it would hide the people there. */
export const PlaceNames = ({ layout, names }: { layout: Layout; names: Record<Place['id'], string> }) =>
  MAP.places.map(({ id }) => (
    <Label key={id} at={onSheet(SHEETS[layout.name], NAMES[id])} soft bare>
      {names[id]}
    </Label>
  ))

interface HospitalProps {
  layout: Layout
  /** In km. */
  at: Point
  /** To a tenth of a kilometre. */
  onMove: (to: Point) => void
  words: { name: string; at: (place: Place['id'], km: number | null) => string }
}

/** In `marks`: the pin that a reader drags. A finger holds its head, which stands 26 px above the place. */
export function Hospital({ layout, at, onMove, words }: HospitalProps) {
  const sheet = SHEETS[layout.name]
  const { place, km } = whereabouts(at)
  const [least, most] = [0, 1].map((end) => onSheet(sheet, { x: HOSPITAL_RANGE.x[end]!, y: HOSPITAL_RANGE.y[end]! })) as [Point, Point]
  const tenths = (value: number) => Math.round(value * 10) / 10
  return (
    <Handle
      name={words.name}
      value={words.at(place, km)}
      at={onSheet(sheet, at)}
      move={{ kind: 'free', step: sheet.scale, bounds: { x: [least.x, most.x], y: [least.y, most.y] } }}
      look={{ width: 24, height: 24, dy: -26 }}
      touch={{ width: 44, height: 44, dy: -26 }}
      onMove={(target) => {
        const { x, y } = inKm(sheet, target)
        onMove({ x: tenths(x), y: tenths(y) })
      }}
    >
      <Mark width={26} height={78}>
        <Pin live />
      </Mark>
    </Handle>
  )
}

interface SieveProps {
  layout: Layout
  /** The middle of the first row, and from one row to the next. */
  top: number
  down: number
  rows: readonly { label: string; people: number }[]
}

/** Drawing units. `bar` is the distance from the middle of a name to the middle of its bar. */
const SIEVES = {
  narrow: { label: 16, from: 122, bar: 0 },
  wide: { label: 640, from: 640, bar: 22 },
}
/** How long one person is. All 300 are 192 units, which leaves room for the number at the end on every screen. */
const PERSON = 0.64

/** In `marks`: how many people are left after each filter. One person or more never draws shorter than 3 units. */
export function Sieve({ layout, top, down, rows }: SieveProps) {
  const { label, from, bar } = SIEVES[layout.name]
  const bars = rows.map(({ people }, i) => ({ y: top + i * down + bar, length: people && Math.max(3, people * PERSON) }))
  return (
    <>
      <Over>
        <path d={bars.map(({ y, length }) => (length ? `M${from} ${y - 4}h${fmt(length)}v8h${fmt(-length)}z` : '')).join('')} />
      </Over>
      {rows.map(({ label: name }, i) => (
        <Label key={name} at={{ x: label, y: top + i * down }} anchor="start" soft>
          {name}
        </Label>
      ))}
      {rows.map(({ label: name, people }, i) => (
        <Label key={name} at={{ x: from + bars[i]!.length, y: bars[i]!.y }} dx={people ? 6 : 0} anchor="start" strong>
          {people}
        </Label>
      ))}
    </>
  )
}

interface GroupPickerProps {
  /** Whose group it is. */
  label: string
  group: BloodGroup
  onChange: (group: BloodGroup) => void
  words: { sign: string; signs: Record<'+' | '-', { text: string; spoken: string }> }
}

/** Under the stage: one of the eight groups, picked as a letter and a sign. */
export function GroupPicker({ label, group, onChange, words }: GroupPickerProps) {
  const [letter, sign] = splitGroup(group)
  return (
    <div className="control-pair">
      <Choice
        label={label}
        options={LETTERS.map((value) => ({ value, text: value }))}
        value={letter}
        onChange={(value) => onChange(`${value}${sign}`)}
      />
      <Choice
        label={words.sign}
        name={slug(`${label} ${words.sign}`)}
        options={SIGNS.map((value) => ({ value, text: words.signs[value].text, label: words.signs[value].spoken }))}
        value={sign}
        onChange={(value) => onChange(`${letter}${value}`)}
      />
    </div>
  )
}

/** In the key: a person as the map draws them, at a size that can be read there. */
export const PersonMark = ({ part }: { part: Part }) => (
  // Its box is lower than the drawing, so that the person stands level with the words and not above them.
  <Mark width={14} height={10}>
    <People people={[{ at: { x: 0, y: 0 }, part }]} ring={5.5} disc={6.25} />
  </Mark>
)
