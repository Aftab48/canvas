'use client'

import { Fragment, useMemo, useReducer, type ReactNode } from 'react'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { count, fmt, length, list } from '@/kit/format'
import { dotsPath, pathOf, type Layout } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Arrowhead, Cross } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Over, Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import { Switch } from '@/kit/Switch'
import { cityCaption, judgeCity, uncertainty, type CityVerdict, type Point } from '@/lib/gps'
import { phoneLocationFigure7 as words } from '@/strings/en'
import { apart } from './city-balloons'
import { longestDetour, mapOn, onSheet, signalsOn, streetOn } from './city-map'
import { CITY, MODEL, moveOn, reduce, ROUGH_REACH, SHEETS, START } from './city-state'
import { Pin, Pins } from './pins'
import { DotShape, Oval, PANELS, PhoneDisc, SatelliteShape } from './shapes'
import { LETTERS, signalPath, toStage, toStageAngle, toWorld, type Sheet } from './shared'

const TONES: Record<CityVerdict, 'pass' | 'fault' | undefined> = {
  'no-fix-indoors': 'fault',
  'no-fix': 'fault',
  wrong: 'fault',
  close: 'pass',
  off: undefined,
  jumped: 'fault',
}

/** As long as they get, for the room that the captions and the readouts keep. */
const LONGEST = { heard: 2, total: 6, late: 3, blocked: 3, opening: { heard: count(5), late: count(3) }, miss: length(24), reach: length(100), alone: length(100) }
/** Which caption takes the most lines depends on the width of the phone and on its fonts. */
const CAPTION_ROOM = Object.values(words.caption).map((caption) => caption(LONGEST))

/** The street from edge to edge, and the buildings, which hide what runs behind them. They never change. */
const Ground = ({ sheet }: { sheet: Sheet }) => (
  <>
    <path className="line-context" d={streetOn(sheet).map(pathOf).join('')} />
    {CITY.buildings.map((building, i) => {
      const { x, y, width, height } = onSheet(sheet, building)
      return <rect key={i} className="solid" x={fmt(x)} y={fmt(y)} width={fmt(width)} height={fmt(height)} />
    })}
  </>
)
const GROUND: Record<Layout['name'], ReactNode> = { narrow: <Ground sheet={SHEETS.narrow} />, wide: <Ground sheet={SHEETS.wide} /> }

// Nor do these: only their places change.
const SATELLITES = LETTERS.map((letter) => <SatelliteShape key={letter} letter={letter} />)
const HATCHED = <path d={PANELS} />
const CROSS = (
  <g transform="translate(-6 -6)">
    <Cross size={12} />
  </g>
)
const PHONE = <PhoneDisc />

/** For the numbers of a dot that isn't there. */
const NOWHERE = { x: NaN, y: NaN, xx: NaN, xy: NaN, yy: NaN }

export default function WalkIntoTheCity() {
  const [state, dispatch] = useReducer(reduce, START)
  const { phone, help, reflections, touched } = state
  // A dot that is settling redraws the figure without a change of these three.
  const reading = useMemo(() => judgeCity(CITY, phone, { help, reflections }, MODEL), [phone, help, reflections])
  const { signals, heard, late, blocked, rough, dot, alone } = reading
  const { x, y } = dot?.at ?? NOWHERE
  const { xx, xy, yy } = dot?.covariance ?? NOWHERE
  const shown = useSettled({ x, y, xx, xy, yy })
  const oval = uncertainty(dot && { ...dot.covariance, xx: shown.xx, xy: shown.xy, yy: shown.yy }, MODEL.confidence)

  const total = signals.length
  const [miss, reach] = dot ? [length(dot.miss), length(dot.oval.radius)] : [words.readouts.none, words.readouts.none]
  const spoken = dot && { miss: length(dot.miss, { spoken: true }), reach: length(dot.oval.radius, { spoken: true }) }
  const parts = (['direct', 'reflected', 'blocked'] as const).flatMap((way) => {
    const names = LETTERS.filter((_, i) => signals[i]!.state === way)
    return names.length ? words.signals[way](list(names), names.length, length(signals[longestDetour(signals)]?.extra ?? 0, { spoken: true })) : []
  })

  return (
    <Figure
      number={7}
      title={words.title}
      caption={words.caption[cityCaption(reading, !touched)]({
        heard,
        total,
        late,
        blocked,
        opening: { heard: count(heard), late: count(late) },
        miss,
        reach,
        alone: alone ? length(alone.miss) : '',
      })}
      captionRoom={CAPTION_ROOM}
      description={words.description(phone === START.phone ? 'corner' : reading.isIndoors ? 'indoors' : 'outdoors', list(parts), spoken && spoken.miss, help)}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        // Straight in the controls they would spread over the height of the readouts.
        <div>
          <div className="switches">
            <Switch label={words.help} on={help} onChange={(on) => dispatch({ type: 'help', on })} />
            <Switch label={words.reflections} on={reflections} onChange={(on) => dispatch({ type: 'reflections', on })} />
          </div>
        </div>
      }
      readouts={
        <>
          <Readout value={words.verdict[reading.verdict]} tone={TONES[reading.verdict]} room={words.verdict.wrong} />
          <Readout label={words.readouts.heard} value={words.readouts.of(heard, total)} />
          <Readout label={words.readouts.miss} value={miss} spoken={spoken?.miss} room={LONGEST.reach} />
          <Readout label={words.readouts.reach} value={reach} spoken={spoken?.reach} room={LONGEST.reach} />
        </>
      }
      keyItems={words.key.map((text, i) => ({ mark: i + 1, text }))}
    >
      <Stage
        wide={{ height: 440 }}
        narrow={{ height: 420 }}
        art={({ name }) => {
          const sheet = SHEETS[name]
          const drawn = signalsOn(name, signals)
          const guess = rough && toStage(sheet, rough)
          const bounces = dotsPath(drawn.flatMap(({ points }) => points.slice(1, -1)))
          return (
            <>
              {/* A dot from the rough place alone has the same circle, which is drawn once, over the buildings. */}
              {oval.ok && heard > 0 && <Oval at={toStage(sheet, shown)} oval={oval} scale={sheet.scale} turn={toStageAngle(sheet, oval.angle)} />}
              {GROUND[name]}
              {guess && <circle className="line-context" cx={fmt(guess.x)} cy={fmt(guess.y)} r={fmt(ROUGH_REACH * sheet.scale)} />}
              <path className="line-route" d={drawn.map(({ points }) => signalPath(...points)).join('')} />
              <path className="dots" d={bounces} />
              <path className="dots on-dark" style={vars({ '--dot': 'var(--dot-1)' })} d={bounces} />
            </>
          )
        }}
        marks={(layout) => {
          const sheet = SHEETS[layout.name]
          const map = mapOn(layout, reading, phone, miss)
          // How far a settling dot still has to go.
          const [now, end] = [shown, { x, y }].map((at) => toStage(sheet, at)) as [Point, Point]
          const detour = map.detour && words.detour(length(map.detour.extra))
          const isOnPhone = apart(now, map.phone) < 17
          const blockedOnes = map.signals.filter(({ state }) => state === 'blocked')
          const slid = (at: Point) => ({ x: at.x + (now.x - end.x), y: at.y + (now.y - end.y) })
          const balloons = map.balloons.map((one) => (one.n === 1 && map.dot?.isSeen ? { ...one, at: slid(one.at), to: slid(one.to) } : one))
          return (
            <>
              <Pins>
                <Pin at={map.phone}>
                  <path className="line-detail" d={map.heads} />
                </Pin>
                {/* Under the phone, where against a wall four of them would lie on top of one another. */}
                {blockedOnes.map(({ points }, i) => (
                  <Pin key={i} at={points[1]!}>
                    {CROSS}
                  </Pin>
                ))}
              </Pins>
              {map.detour?.at && <Label at={map.detour.at}>{detour}</Label>}
              {map.miss && (
                <Dimension from={map.miss.from} to={slid(map.miss.to)}>
                  {miss}
                </Dimension>
              )}
              <Handle
                name={words.phone.name}
                value={words.phone.at(heard, total, spoken && spoken.miss)}
                at={map.phone}
                home={toStage(sheet, START.phone)}
                move={moveOn(sheet)}
                look={{ width: 34, height: 34 }}
                onMove={(target) => {
                  // A press moves nothing yet.
                  if (target.x !== map.phone.x || target.y !== map.phone.y) dispatch({ type: 'walk', to: toWorld(sheet, target) })
                }}
              >
                {PHONE}
              </Handle>
              {/* One path for all the leaders, under the dot. A <Callout to> each would lay four more drawings over the stage. */}
              <Over>
                <path className="leader" d={balloons.map(({ at, to }) => pathOf([at, to])).join('')} />
              </Over>
              <Pins>
                {map.signals.map(({ points }, i) => (
                  <Pin key={i} at={points[0]}>
                    {SATELLITES[i]}
                  </Pin>
                ))}
                <Hatch name="not-heard" close>
                  {blockedOnes.map(({ points }, i) => (
                    <Pin key={i} at={points[0]}>
                      {HATCHED}
                    </Pin>
                  ))}
                </Hatch>
                {map.dot?.isSeen && (
                  <Pin at={slid(map.dot.at)}>
                    {/* The outline is pale in the blueprint theme, and on the phone's yellow it would be lost. */}
                    <g className={isOnPhone ? 'on-signal' : undefined}>
                      <DotShape live={touched} />
                    </g>
                  </Pin>
                )}
              </Pins>
              {map.dot && !map.dot.isSeen && <Arrowhead at={map.dot.at} from={map.phone} className="" />}
              {balloons.map(({ n, at, side }) => (
                <Fragment key={n}>
                  <Callout n={n} at={at} />
                  {side && (
                    <Label at={at} dx={side * 15} anchor={side === 1 ? 'start' : 'end'}>
                      {detour}
                    </Label>
                  )}
                </Fragment>
              ))}
            </>
          )
        }}
      />
    </Figure>
  )
}
