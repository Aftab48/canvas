'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Figure } from '@/kit/Figure'
import { fmt, percent, plural, thousands } from '@/kit/format'
import type { Layout, Point } from '@/kit/geometry'
import { Handle } from '@/kit/Handle'
import { Label } from '@/kit/Label'
import { Cross, Tick } from '@/kit/Mark'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Slider } from '@/kit/Slider'
import { Stage } from '@/kit/Stage'
import { holdLogo, LEVELS, logoAnswers, logoCaption, logoCover, lostInSight, type Level, type Logo } from '@/lib/qr'
import { qrCodeFigure7 as words } from '@/strings/en'
import { codeAt, examine, mostBlocks } from './address'
import { LostParts, RepairBoxes, RepairMarks } from './print'

interface State extends Logo {
  level: Level
  /** The bytes each block had lost before the last action, or null when there is nothing to compare with. */
  before: readonly number[] | null
  last: 'none' | 'width' | 'move' | 'level'
}

type Action =
  | { type: 'width'; width: number }
  /** `starts` is a new move: a press or an arrow key. Without it the logo goes on from where it is. */
  | { type: 'move'; to: Point; starts: boolean }
  | { type: 'level'; level: Level }
  | { type: 'reset' }

const START: State = { level: 'M', width: 24, centre: { x: 0.5, y: 0.5 }, before: null, last: 'none' }

/** The key line as it is at the level with the most blocks, which is the one that takes the most room. */
const BLOCKS_AT_MOST = mostBlocks()
const MOST_BLOCKS = { mark: [1, BLOCKS_AT_MOST] as const, text: words.key(BLOCKS_AT_MOST) }

function findingsOf(state: State) {
  const code = codeAt(state.level)
  const covered = logoCover(code.size, state)
  const findings = examine(code, covered)
  return { code, covered, findings, answers: logoAnswers(code, findings.located, findings.decoded) }
}

const lostBytes = (state: State) => findingsOf(state).findings.report.blocks.map(({ changed }) => changed.length)

function reduce(state: State, action: Action): State {
  switch (action.type) {
    case 'width': {
      const { width } = action
      const now = lostBytes(state)
      // A slider doesn't say when a drag begins, so one run of changes counts as one action, from its lowest point.
      const before = state.last === 'width' && state.before ? state.before.map((lost, i) => Math.min(lost, now[i]!)) : now
      return { ...state, width, centre: holdLogo({ ...state, width }), before, last: 'width' }
    }
    case 'move':
      return { ...state, centre: action.to, before: action.starts ? lostBytes(state) : state.before, last: 'move' }
    case 'level':
      return { ...state, level: action.level, before: null, last: 'level' }
    case 'reset':
      return START
  }
}

/** `strips` is the middle of the first repair strip. */
const PLACES = {
  narrow: { plate: { x: 22, y: 12, side: 315 }, strips: 350 },
  wide: { plate: { x: 24, y: 30, side: 360 }, strips: 164 },
}

/** The sticker, one square of its code, and the code's corner inside the light margin, in drawing units. */
function printOn({ name }: Layout, size: number) {
  const { plate } = PLACES[name]
  const square = plate.side / (size + 8)
  return { plate, square, code: { x: plate.x + 4 * square, y: plate.y + 4 * square, side: size * square } }
}

/** A logo as a square path, in squares. */
function cardPath({ width, centre }: Logo, size: number) {
  const side = fmt((width / 100) * size)
  return `M${fmt(centre.x * size - side / 2)} ${fmt(centre.y * size - side / 2)}h${side}v${side}h${-side}z`
}

function captionOf(state: State, { code, covered, findings, answers }: ReturnType<typeof findingsOf>) {
  const { report } = findings
  const { blocks, bytesChanged, worst } = report
  const { caption } = words
  const key = logoCaption(answers.verdict, report, state.last === 'level')
  switch (key) {
    case 'level':
      return caption.level(state.level, code.size, words.answer[answers.verdict])
    case 'spared':
      return caption.spared(covered.length)
    case 'scans':
      return caption.scans(blocks.length, covered.length, plural(bytesChanged, words.bytes[0]!, words.bytes[1]!), worst.changed.length, worst.limit)
    case 'beyond':
      return caption.beyond(blocks.length, worst.changed.length, worst.limit)
    case 'neither':
      return caption.neither(answers.lost)
    default:
      return caption[key]
  }
}

export default function CoverItWithALogo() {
  const [state, dispatch] = useReducer(reduce, START)
  const { level, width, centre, before } = state
  const shown = findingsOf(state)
  const { code, findings, answers } = shown
  const { size } = code
  const { blocks, worst } = findings.report
  const hasMoved = centre.x !== START.centre.x || centre.y !== START.centre.y
  const [column, row] = [centre.x, centre.y].map((at) => Math.floor(at * size) + 1) as [number, number]
  const inSight = { ...findings, located: lostInSight(findings.located, findings.damaged) }
  const answer = (isSo: boolean) => ({ value: isSo ? words.readouts.yes : words.readouts.no, tone: isSo ? 'pass' : 'fault', room: words.readouts.yes }) as const

  return (
    <Figure
      number={7}
      title={words.title}
      caption={captionOf(state, shown)}
      captionRoom={[words.caption.lost, words.caption.neither(2)]}
      sayCaption
      description={words.description(
        size,
        { width: percent(width, 100), column, row },
        answers.lost,
        blocks.map(({ changed }) => changed.length),
        worst.limit,
        words.verdict[answers.verdict],
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <>
          <Slider
            label={words.width}
            value={width}
            min={8}
            max={60}
            ticks={13}
            format={(value) => percent(value, 100)}
            onChange={(value) => dispatch({ type: 'width', width: value })}
          />
          <Choice
            label={words.levels.label}
            options={LEVELS.map((value) => ({ value, text: words.levels[value] }))}
            value={level}
            onChange={(value) => dispatch({ type: 'level', level: value })}
          />
        </>
      }
      readouts={
        <>
          <Readout value={words.verdict[answers.verdict]} tone={answers.verdict === 'scans' ? 'pass' : 'fault'} />
          <Readout label={words.readouts.found} {...answer(answers.found)} />
          <Readout label={words.readouts.read} {...answer(answers.read)} />
          <Readout
            label={words.readouts.repairs}
            value={words.readouts.of(thousands(worst.changed.length), thousands(worst.limit))}
            room={words.readouts.of('99', '99')}
          />
        </>
      }
      keyItems={[
        { mark: blocks.length > 1 ? [1, blocks.length] : 1, text: words.key(blocks.length), room: MOST_BLOCKS },
        // As wide and as tall as a balloon, so that the two texts of the key stand level, one above the other or side by side.
        { mark: <span style={{ inlineSize: 'var(--balloon)', lineHeight: 'var(--balloon)', textAlign: 'center' }}><Tick /></span>, text: words.marker },
      ]}
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 392 }}
        print={level}
        art={(layout) => {
          const { plate, square } = printOn(layout, size)
          const [home, card] = [START, state].map((logo) => cardPath(logo, size))
          return (
            <>
              <Sticker {...plate} size={size}>
                <path className="dark" d={darkPath(findings.damaged, size)} />
                {hasMoved && (
                  <>
                    <path className="casing" d={home} />
                    <path className="line-past" d={home} />
                  </>
                )}
                <LostParts code={code} findings={inSight} scale={square} />
                <g className="handle-art">
                  <path className="casing" d={card} />
                  <path className="live" stroke="none" d={card} />
                  <path d={card} />
                  <circle cx={fmt(centre.x * size)} cy={fmt(centre.y * size)} r={fmt(0.003 * width * size)} />
                </g>
              </Sticker>
              <RepairBoxes layout={layout} top={PLACES[layout.name].strips} blocks={blocks} before={before} />
            </>
          )
        }}
        marks={(layout) => {
          const { plate, square, code: print } = printOn(layout, size)
          const side = (width / 100) * print.side
          const half = side / 2
          const { topLeft, topRight, bottomLeft } = findings.located
          // In the light margin beside the middle of each corner marker.
          const [near, far] = [7.5 * square, plate.side - 7.5 * square]
          const markers = [
            { isThere: topLeft, x: 2 * square, y: near },
            { isThere: topRight, x: plate.side - 2 * square, y: near },
            { isThere: bottomLeft, x: 2 * square, y: far },
          ]
          return (
            <>
              {markers.map(({ isThere, x, y }, i) => {
                const Sign = isThere ? Tick : Cross
                return <Sign key={i} at={{ x: plate.x + x, y: plate.y + y }} size={12} className="print" />
              })}
              {layout.name === 'wide' && (
                // Its left end is the edge of the balloons under it, as in figure 1.
                <Label at={{ x: 481, y: 124 }} dx={-9} anchor="start">
                  {words.strips}
                </Label>
              )}
              <RepairMarks layout={layout} top={PLACES[layout.name].strips} blocks={blocks} />
              <Handle
                className="print"
                name={words.logo.name}
                value={words.logo.at(column, row)}
                at={{ x: print.x + centre.x * print.side, y: print.y + centre.y * print.side }}
                move={{
                  kind: 'free',
                  step: square,
                  bounds: { x: [print.x + half, print.x + print.side - half], y: [print.y + half, print.y + print.side - half] },
                }}
                look={{ width: side, height: side, units: true, square: true }}
                onMove={({ x, y }, { phase, by }) => {
                  // Where a drag ends it has been already.
                  if (phase === 'end' && by === 'pointer') return
                  dispatch({
                    type: 'move',
                    to: { x: (x - print.x) / print.side, y: (y - print.y) / print.side },
                    starts: phase !== 'move',
                  })
                }}
              >
                {null}
              </Handle>
            </>
          )
        }}
      />
    </Figure>
  )
}
