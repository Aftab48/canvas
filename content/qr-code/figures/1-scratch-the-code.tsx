'use client'

import { useReducer } from 'react'
import { Choice } from '@/kit/Choice'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { fmt, thousands } from '@/kit/format'
import { Label } from '@/kit/Label'
import { Readout } from '@/kit/Readout'
import { Sheet, Stage } from '@/kit/Stage'
import { LEVELS, scratchCaption, versionInfo } from '@/lib/qr'
import { qrCodeFigure1 as words } from '@/strings/en'
import { codeAt, examine, mostBlocks, type Findings } from './address'
import { RepairBoxes, RepairMarks } from './print'
import { Coin, ScratchedSticker } from './scratch'
import { reduce, START, type State } from './scratch-state'

/** `ruler` is the height of the dimension line over the code, `strips` the middle of the first repair strip. */
const PLACES = {
  narrow: { plate: { x: 22, y: 32, side: 315 }, ruler: 18, strips: 370 },
  wide: { plate: { x: 24, y: 36, side: 360 }, ruler: 20, strips: 164 },
}

/** Every square of the largest code, for the room its readout keeps. */
const MOST_SQUARES = thousands(codeAt('H').size ** 2)

/** The key line as it is at the level with the most blocks, which is the one that takes the most room. */
const BLOCKS_AT_MOST = mostBlocks()
const MOST_BLOCKS = { mark: [1, BLOCKS_AT_MOST] as const, text: words.key(BLOCKS_AT_MOST) }

function captionOf({ level, last }: State, { verdict, report }: Findings) {
  const { version, size } = codeAt(level)
  const { blocks, bytesChanged, worst } = report
  const key = scratchCaption(verdict, report, last === 'level')
  switch (key) {
    case 'level':
      return words.caption.level(level, size, verdict === 'scans')
    case 'scans':
      return words.caption.scans(bytesChanged, versionInfo(version, level).totalBytes)
    case 'beyond':
      return words.caption.beyond(blocks.length, worst.changed.length, worst.limit)
    default:
      return words.caption[key]
  }
}

export default function ScratchTheCode() {
  const [state, dispatch] = useReducer(reduce, START)
  const { level, hit, before } = state
  const { size } = codeAt(level)
  const findings = examine(codeAt(level), hit)
  const { verdict, report } = findings
  const { blocks, worst } = report

  return (
    <Figure
      number={1}
      title={words.title}
      caption={captionOf(state, findings)}
      captionRoom={[words.caption.notFound, words.caption.format]}
      sayCaption
      description={words.description(size, worst.limit, blocks.map(({ changed }) => changed.length), words.verdict[verdict])}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <Choice
          label={words.levels.label}
          options={LEVELS.map((value) => ({ value, text: words.levels[value] }))}
          value={level}
          onChange={(value) => dispatch({ type: 'level', level: value })}
        />
      }
      readouts={
        <>
          <Readout value={words.verdict[verdict]} tone={verdict === 'scans' ? 'pass' : 'fault'} />
          <Readout
            label={words.readouts.squares}
            value={words.readouts.of(thousands(hit.size), thousands(size ** 2))}
            room={words.readouts.of(MOST_SQUARES, MOST_SQUARES)}
          />
          <Readout
            label={words.readouts.repairs}
            value={words.readouts.of(thousands(worst.changed.length), thousands(worst.limit))}
            room={words.readouts.of('99', '99')}
          />
        </>
      }
      keyItems={[{ mark: blocks.length > 1 ? [1, blocks.length] : 1, text: words.key(blocks.length), room: MOST_BLOCKS }]}
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 412 }}
        print={level}
        art={(layout) => {
          const { plate, ruler, strips } = PLACES[layout.name]
          const margin = (4 * plate.side) / (size + 8)
          const rise = `V${ruler - 6}`
          return (
            <>
              <path className="line-detail" d={`M${fmt(plate.x + margin)} ${plate.y}${rise}M${fmt(plate.x + plate.side - margin)} ${plate.y}${rise}`} />
              <RepairBoxes layout={layout} top={strips} blocks={blocks} before={before} />
            </>
          )
        }}
        marks={(layout) => {
          const { plate, ruler, strips } = PLACES[layout.name]
          const margin = (4 * plate.side) / (size + 8)
          return (
            <>
              <Sheet x={plate.x} y={plate.y} width={plate.side} height={plate.side} still="qr-code">
                <ScratchedSticker plate={plate} state={state} findings={findings} />
              </Sheet>
              <Dimension from={{ x: plate.x + margin, y: ruler }} to={{ x: plate.x + plate.side - margin, y: ruler }}>
                {words.width(size)}
              </Dimension>
              {layout.name === 'wide' && (
                // Its left end is the edge of the balloons under it, which keep their 18 px when the drawing shrinks.
                <Label at={{ x: 481, y: 124 }} dx={-9} anchor="start">
                  {words.strips}
                </Label>
              )}
              <RepairMarks layout={layout} top={strips} blocks={blocks} />
              <Coin layout={layout} plate={plate} state={state} dispatch={dispatch} words={words.coin} />
            </>
          )
        }}
      />
    </Figure>
  )
}
