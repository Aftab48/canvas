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
import { Arrowhead, Cross, Mark } from '@/kit/Mark'
import { useSettled } from '@/kit/motion'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'
import { Switch } from '@/kit/Switch'
import { cityCaption, judgeCity, uncertainty, type CityVerdict, type Point, type Signal } from '@/lib/gps'
import { phoneLocationFigure7 as words } from '@/strings/en'
import { longestDetour, mapOn, onSheet, signalsOn, streetOn } from './city-map'
import { CITY, MODEL, moveOn, reduce, ROUGH_REACH, SHEETS, START } from './city-state'
import { Dot, Oval, PANELS, PhoneDisc, Satellite } from './shapes'
import { LETTERS, signalPath, toStage, toStageAngle, toWorld, type Sheet } from './shared'

const TONES: Record<CityVerdict, 'pass' | 'fault' | undefined> = {
  'no-fix-indoors': 'fault',
  'no-fix': 'fault',
  wrong: 'fault',
  close: 'pass',
  off: undefined,
  jumped: 'fault',
}

/** As long as they get, for the room that the captions keep. */
const LONGEST = { heard: 2, total: 6, late: 3, blocked: 3, opening: { heard: count(5), late: count(3) }, miss: length(24), reach: length(100), alone: length(100) }

/** The street from edge to edge, and the buildings, which hide what runs behind them. They never change. */
const Ground = ({ sheet }: { sheet: Sheet }) => (
  <>
    <path className="line-context" d={streetOn(sheet).map(pathOf).join('')} />
    {CITY.buildings.map((building, i) => (
      <rect key={i} className="solid" {...onSheet(sheet, building)} />
    ))}
  </>
)
const GROUND: Record<Layout['name'], ReactNode> = { narrow: <Ground sheet={SHEETS.narrow} />, wide: <Ground sheet={SHEETS.wide} /> }

/** For the numbers of a dot that isn't there. */
const NOWHERE = { x: NaN, y: NaN, xx: NaN, xy: NaN, yy: NaN }

const namesOf = (signals: readonly Signal[], state: Signal['state']) => LETTERS.filter((_, i) => signals[i]!.state === state)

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
  const parts = (['direct', 'reflected', 'blocked'] as const).flatMap((state) => {
    const names = namesOf(signals, state)
    return names.length ? words.signals[state](list(names), names.length, length(signals[longestDetour(signals)]?.extra ?? 0, { spoken: true })) : []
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
      captionRoom={[words.caption.shared(LONGEST), words.caption['help-only'](LONGEST)]}
      description={words.description(!touched ? 'corner' : reading.isIndoors ? 'indoors' : 'outdoors', list(parts), spoken && spoken.miss, help)}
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
          <Readout label={words.readouts.miss} value={miss} spoken={spoken?.miss} room={words.readouts.none} />
          <Readout label={words.readouts.reach} value={reach} spoken={spoken?.reach} room={words.readouts.none} />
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
          const bounces = dotsPath(drawn.flatMap(({ points }) => points.slice(1, -1)))
          return (
            <>
              {/* A dot from the rough place alone has the same circle, which is drawn once, over the buildings. */}
              {oval.ok && heard > 0 && <Oval at={toStage(sheet, shown)} oval={oval} scale={sheet.scale} turn={toStageAngle(sheet, oval.angle)} />}
              {GROUND[name]}
              {rough && <RoughPlace at={toStage(sheet, rough)} reach={ROUGH_REACH * sheet.scale} />}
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
          const slid = (at: Point) => ({ x: at.x + now.x - end.x, y: at.y + now.y - end.y })
          return (
            <>
              <Mark at={map.phone} width={52} height={52} className="line-detail">
                <path d={map.heads} />
              </Mark>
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
                <PhoneDisc />
              </Handle>
              {map.signals.map(({ state, points }, i) => (
                <Satellite key={i} letter={LETTERS[i]!} at={points[0]}>
                  {state === 'blocked' && (
                    <Hatch name={LETTERS[i]!} close>
                      <path d={PANELS} />
                    </Hatch>
                  )}
                </Satellite>
              ))}
              {map.signals.map(({ state, points }, i) => state === 'blocked' && <Cross key={i} at={points[1]} size={12} />)}
              {map.dot && (map.dot.isSeen ? <Dot at={slid(map.dot.at)} live={touched} /> : <Arrowhead at={map.dot.at} from={map.phone} className="" />)}
              {map.balloons.map(({ n, at, to, side }) => (
                <Fragment key={n}>
                  {n === 1 && map.dot?.isSeen ? <Callout n={n} at={slid(at)} to={slid(to)} /> : <Callout n={n} at={at} to={to} />}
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

/** The circle that holds the phone as often as an oval does, going by Wi-Fi and cell towers alone. */
const RoughPlace = ({ at, reach }: { at: Point; reach: number }) => <circle className="line-context" cx={fmt(at.x)} cy={fmt(at.y)} r={fmt(reach)} />
