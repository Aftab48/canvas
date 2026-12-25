'use client'

import { useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, length, thousands } from '@/kit/format'
import { along, type Layout, type Point } from '@/kit/geometry'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import { alongRay, distance, oneSignal } from '@/lib/gps'
import { phoneLocationFigure2 as words } from '@/strings/en'
import { balloons, isOnName, pointedAt, ROWS, type Scene } from './circle-places'
import { draggedTo, FULL, moveOn, PHONE, reduce, SHEETS, START } from './circle-state'
import { SatelliteHandle } from './marks'
import { MapPhone } from './shapes'
import { LETTERS, NAMES, toStage } from './shared'

/**
 * How far the line between a satellite and the phone stays from the middle of each, in drawing units: half a hub, and half
 * a phone. Both keep their size in pixels, so this is right for most windows and a pixel or two out in the others.
 */
const EDGES: Record<Layout['name'], { hub: number; phone: Point }> = {
  narrow: { hub: 10, phone: { x: 5.5, y: 11 } },
  wide: { hub: 14, phone: { x: 8, y: 16 } },
}

/** What a number of metres and two arrowheads need in a line between them, in CSS pixels, whichever way it runs. */
const FITS = 66

/** Wider than any of the numbers, for the room that they keep. */
const LONGEST = { time: thousands(8888), distance: length(1888) }

/** In `marks`: how far the phone is, on a line between the two. When they are too close for that, only the readout has it. */
function Between({ satellite, phone, layout, children }: Scene & { layout: Layout; children: string }) {
  const { hub, phone: half } = EDGES[layout.name]
  const from = along([satellite, phone], hub / distance(satellite, phone))
  const back = alongRay({ x: satellite.x - phone.x, y: satellite.y - phone.y }, half, half)
  const to = { x: phone.x + back.x, y: phone.y + back.y }
  return (
    distance(from, to) * layout.px > FITS && (
      <Dimension from={from} to={to}>
        {children}
      </Dimension>
    )
  )
}

/** In `marks`: the numbers of the phone and of one dashed phone. */
function Numbers({ layout, ...scene }: Scene & { layout: Layout }) {
  if (layout.name === 'narrow')
    return balloons(scene).map((beside, i) => beside && <Callout key={i} n={i + 1} at={beside.balloon} to={beside.to} />)
  const target = pointedAt(scene.others)
  return [scene.phone, target && { x: target.x + 8, y: target.y }].map((to, i) => (
    <Callout key={i} n={i + 1} at={{ x: NAMES.x, y: ROWS[i]! }} to={to} name={words.key[i]} wrap={NAMES.wrap} />
  ))
}

export default function OneDistanceOneCircle() {
  const [{ satellite }, dispatch] = useReducer(reduce, START)
  const { took, radius, others } = oneSignal(satellite, PHONE, FULL)
  const printed = { time: thousands(Math.round(took)), distance: length(radius) }
  const spoken = length(radius, { spoken: true })
  const { readouts } = words

  return (
    <Figure
      number={2}
      title={words.title}
      caption={words.caption(printed)}
      captionRoom={[words.caption(LONGEST)]}
      description={words.description(spoken)}
      onReset={() => dispatch({ type: 'reset' })}
      readouts={
        <>
          <Readout value={words.verdict} />
          {/* A row of its own at every width, or on a large phone the distance would slip in beside a short time. */}
          <div style={vars({ flexBasis: '100%' })}>
            <Readout label={readouts.time} value={printed.time} unit={readouts.unit} />
          </div>
          <Readout label={readouts.distance} value={printed.distance} spoken={spoken} room={LONGEST.distance} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
      keyWhen="narrow"
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 440 }}
        art={({ name }) => {
          const { x, y } = toStage(SHEETS[name], satellite)
          return <circle cx={fmt(x)} cy={fmt(y)} r={fmt(radius * SHEETS[name].scale)} />
        }}
        marks={(layout) => {
          const sheet = SHEETS[layout.name]
          const scene: Scene = {
            satellite: toStage(sheet, satellite),
            phone: toStage(sheet, PHONE),
            others: others.map((other) => toStage(sheet, other)),
          }
          return (
            <>
              <Numbers layout={layout} {...scene} />
              <Between layout={layout} {...scene}>
                {printed.distance}
              </Between>
              {scene.others.map((other, i) => (layout.name === 'narrow' || !isOnName(other)) && <MapPhone key={i} at={other} way="past" />)}
              <MapPhone at={scene.phone} />
              <SatelliteHandle
                letter={LETTERS[0]}
                name={words.satellite}
                value={words.at(spoken)}
                at={scene.satellite}
                move={moveOn(sheet)}
                onMove={(target) => dispatch({ type: 'move', to: draggedTo(sheet, target) })}
              />
            </>
          )
        }}
      />
    </Figure>
  )
}
