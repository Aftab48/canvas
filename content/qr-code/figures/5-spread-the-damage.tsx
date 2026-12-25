'use client'

import { useReducer, useSyncExternalStore } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { thousands } from '@/kit/format'
import type { Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Mark } from '@/kit/Mark'
import { Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import { scratchSquares, spreadCaption, versionInfo } from '@/lib/qr'
import { qrCodeFigure5 as words } from '@/strings/en'
import { codeAt, examine, type Findings } from './address'
import { BandLeaders, BANDS, BlockSquares, Notches, SwatchedBoxes, SwatchedMarks, Swatches } from './blocks'
import { outlinePath } from './outline'

/** `strips` is the middle of the first repair strip. */
const PLACES = {
  narrow: { plate: { x: 22, y: 12, side: 315 }, strips: 350 },
  wide: { plate: { x: 24, y: 30, side: 360 }, strips: 164 },
}

/** Both layouts of the bytes get the mask that the encoder picks for the shuffled one, or the whole picture would change. */
const codeOf = (shuffled: boolean) => codeAt('H', { mask: 6, interleave: shuffled })
const { size, version, level } = codeOf(true)

/** Where the middle of the scratch can go, in squares. It never reaches a corner marker, which is another figure's story. */
const REACH = { x: [9.5, 27.5], y: [10.5, 26.5] } as const

/** One scratch of a fixed size, 5 squares wide and 21 long. */
const squaresUnder = ({ x, y }: Point) => new Set(scratchSquares(size, { x, y: y - 8 }, { x, y: y + 8 }, 5))

interface State {
  /** The middle of the scratch, in squares from the code's corner. */
  centre: Point
  shuffled: boolean
  /** The bytes each block had lost before the last action, or null at rest. Shuffled or not, a block is the same bytes. */
  before: readonly number[] | null
}

type Action = { type: 'move'; to: Point; starts: boolean } | { type: 'shuffle'; on: boolean } | { type: 'reset' }

const START: State = { centre: { x: 16.5, y: 18.5 }, shuffled: true, before: null }
const HOME = outlinePath(squaresUnder(START.centre), size)

const isAt = (one: Point, other: Point) => one.x === other.x && one.y === other.y
const findingsOf = ({ centre, shuffled }: State) => examine(codeOf(shuffled), squaresUnder(centre))
const lostBytes = ({ report }: Findings) => report.blocks.map(({ changed }) => changed.length)

function reduce(state: State, action: Action): State {
  if (action.type === 'reset') return START
  if (action.type === 'shuffle') return { ...state, shuffled: action.on, before: lostBytes(findingsOf(state)) }
  // Most moves of a pointer stay on the same square.
  if (!action.starts && isAt(action.to, state.centre)) return state
  return { ...state, centre: action.to, before: action.starts ? lostBytes(findingsOf(state)) : state.before }
}

function captionOf({ shuffled }: State, { verdict, report: { bytesChanged, worst } }: Findings) {
  const key = spreadCaption(verdict, shuffled)
  const repairs = [worst.changed.length, worst.limit] as const
  return key === 'on' ? words.caption.on(bytesChanged, ...repairs) : words.caption[key](...repairs)
}

/** False in the server's HTML, and true as soon as the figure is live. */
const useIsLive = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

export default function SpreadTheDamage() {
  const [state, dispatch] = useReducer(reduce, START)
  const isLive = useIsLive()
  const { centre, shuffled, before } = state
  const findings = findingsOf(state)
  const { verdict, report } = findings
  const { blocks, bytesChanged, worst } = report

  return (
    <Figure
      number={5}
      title={words.title}
      caption={captionOf(state, findings)}
      captionRoom={[words.caption.offScans(10, worst.limit)]}
      sayCaption
      description={words.description(shuffled, worst.limit, lostBytes(findings), words.verdict[verdict])}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        // Alone among the controls it would stretch to the height of the readouts, and stand beside the middle one.
        <div>
          <Switch label={words.shuffle} on={shuffled} onChange={(on) => dispatch({ type: 'shuffle', on })} />
        </div>
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={verdict === 'scans' ? 'pass' : 'fault'} />
          <Readout
            label={words.readouts.repairs}
            value={words.readouts.of(thousands(worst.changed.length), thousands(worst.limit))}
            room={words.readouts.of('99', '99')}
          />
          <Readout
            label={words.readouts.bytes}
            value={words.readouts.of(thousands(bytesChanged), thousands(versionInfo(version, level).totalBytes))}
          />
        </>
      }
      keyItems={[
        { mark: [1, blocks.length], text: words.key(blocks.length) },
        { mark: <Swatches />, text: words.swatches(blocks.length) },
      ]}
      note={words.note}
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 392 }}
        print={shuffled}
        art={(layout) => {
          const { plate, strips } = PLACES[layout.name]
          const scratch = outlinePath(squaresUnder(centre), size)
          return (
            <>
              <Sticker {...plate} size={size}>
                <Notches figure={5} layout={layout.name} />
                {/* Once the figure is live, the other layout of the blocks waits there unseen. Drawing it only at the first flip
                    of the switch kept a CPU slowed four times busy for 70 ms, and this way it is 45. */}
                {[true, false].map(
                  (on) =>
                    (isLive || on === shuffled) && (
                      <g key={String(on)} visibility={on === shuffled ? undefined : 'hidden'}>
                        <BlockSquares code={codeOf(on)} figure={5} layout={layout.name} />
                      </g>
                    ),
                )}
                {!shuffled && <BandLeaders />}
                {!isAt(centre, START.centre) && (
                  <>
                    <path className="casing" d={HOME} />
                    <path className="line-past" d={HOME} />
                  </>
                )}
                <g className="handle-art">
                  <path className="live" stroke="none" d={scratch} />
                  <path d={scratch} />
                </g>
              </Sticker>
              <SwatchedBoxes layout={layout} top={strips} blocks={blocks} before={before} />
            </>
          )
        }}
        marks={(layout) => {
          const { plate, strips } = PLACES[layout.name]
          const square = plate.side / (size + 8)
          const on = ({ x, y }: Point) => ({ x: plate.x + (x + 4) * square, y: plate.y + (y + 4) * square })
          const [from, to] = [on({ x: REACH.x[0], y: REACH.y[0] }), on({ x: REACH.x[1], y: REACH.y[1] })]
          return (
            <>
              {layout.name === 'wide' && (
                // Its left end is the edge of the balloons under it, which keep their 18 px when the drawing shrinks.
                <Label at={{ x: 481, y: 124 }} dx={-9} anchor="start">
                  {words.strips}
                </Label>
              )}
              <SwatchedMarks layout={layout} top={strips} blocks={blocks} />
              {!shuffled && BANDS.map((band, i) => <Callout key={i} n={i + 1} at={on(band)} className="print" />)}
              <Handle
                className="print"
                name={words.scratch.name}
                value={words.scratch.at(Math.ceil(centre.x), Math.ceil(centre.y))}
                at={on(centre)}
                move={{ kind: 'free', step: square, bounds: { x: [from.x, to.x], y: [from.y, to.y] }, snap: true }}
                look={{ width: 5 * square, height: 21 * square, units: true, square: true }}
                onMove={({ x, y }, { phase, by }) => {
                  // Where a drag ends it has been already.
                  if (phase === 'end' && by === 'pointer') return
                  dispatch({
                    type: 'move',
                    to: { x: Math.floor((x - plate.x) / square - 4) + 0.5, y: Math.floor((y - plate.y) / square - 4) + 0.5 },
                    starts: phase !== 'move',
                  })
                }}
              >
                {/* The scratch itself is drawn under the marks, at its true size. This is only the grip. */}
                <Mark width={24} height={24}>
                  <circle className="line-detail" r={11.5} />
                </Mark>
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
