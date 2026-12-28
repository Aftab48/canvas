import type { Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Disc, Mark } from '@/kit/Mark'
import { ACTORS, type Actor } from '@/lib/upi'
import type { WordsProps } from './party-map'
import { lensStops, type Places } from './places'

const STACKED = { gridArea: '1 / 1' }

interface LensProps {
  layout: Layout
  places: Places
  /** The party under it. */
  on: Actor
  /** Comes with every move, during a drag as well: the party nearest to the lens. */
  onLook: (actor: Actor) => void
  words: WordsProps['words']
}

/**
 * In `marks`: a lens over one party of the map, for what that party can read. The handle is the knob at its right-hand side;
 * its rings can be dragged too. Dragged, it follows the finger, and let go it settles on the nearest party.
 */
export function Lens({ layout, places, on, onLook, words }: LensProps) {
  const { inner, outer, knob } = places.lens
  const stops = lensStops(places).map(({ x, y }) => ({ x: x + knob, y }))
  const i = ACTORS.indexOf(on)
  // From the far side of the rings to the far side of the knob.
  const reach = knob + outer + 12 / layout.px
  const box = 2 * (knob + outer + 2)
  return (
    <Handle
      name={words.lens.name}
      value={words.lens.at(i + 1, words.parties[on])}
      at={stops[i]!}
      move={{ kind: 'stops', stops }}
      onMove={(_, { stop }) => onLook(ACTORS[stop]!)}
      touch={{ width: reach, height: 2 * outer, dx: 12 / layout.px - reach / 2, units: true }}
    >
      {/* Without a line height of 0 the page's own lifts the lens two pixels off its point. */}
      <span style={{ display: 'grid', placeItems: 'center', lineHeight: 0 }}>
        <span style={STACKED}>
          <Mark width={box} height={box} units>
            <circle cx={-knob} r={inner} />
            <circle className="line-detail" cx={-knob} r={outer} />
          </Mark>
        </span>
        <span style={STACKED}>
          <Disc />
        </span>
      </span>
    </Handle>
  )
}
