'use client'

import { useReducer } from 'react'
import { Balloon } from '@/kit/Balloon'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { list, percent, thousands } from '@/kit/format'
import { Hatch } from '@/kit/Hatch'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { Switch } from '@/kit/Switch'
import { LAYER_OF, PARTS, partsCaption, squaresOfLayers, type Layer, type Part } from '@/lib/qr'
import { qrCodeFigure2 as words } from '@/strings/en'
import { codeAt } from './address'
import { bordersPath, outlinePath } from './outline'
import { SOFT } from './print'

interface State {
  on: ReadonlySet<Part>
  /** The part whose switch the reader moved last. */
  last: Part | null
}

type Action = { type: 'switch'; part: Part } | { type: 'reset' }

const START: State = { on: new Set(['message']), last: null }

function reduce({ on }: State, action: Action): State {
  if (action.type === 'reset') return START
  const { part } = action
  return { on: new Set(PARTS.filter((one) => (one === part ? !on.has(one) : on.has(one)))), last: part }
}

const { size, modules, roles } = codeAt('M')
const TOTAL = size ** 2
const LAYERS = roles.map((role) => LAYER_OF[role])
const SQUARES = squaresOfLayers(roles)
/** In the order of the balloons: the parts, and then the squares that belong to none. */
const NUMBERED = [...PARTS, 'spare'] as const satisfies readonly Layer[]

/** The sticker, and how far across the drawing the balloons at its left and at its right stand. */
const PLACES = {
  narrow: { plate: { x: 32, y: 6, side: 296 }, balloons: [46, 314] },
  wide: { plate: { x: 255, y: 25, side: 370 }, balloons: [236, 644] },
} as const

/**
 * The end of each leader, in squares from the corner of the code: the edge of a part, or a light patch in an area. Leaders
 * run level, along the rows where they cross the fewest dark squares once everything is printed.
 */
const ENDS: Record<Layer, readonly [column: number, row: number]> = {
  corners: [0, 3.5],
  timing: [6, 9.5],
  alignment: [25, 23.5],
  format: [size, 8.5],
  message: [27.5, 14.5],
  check: [3, 12.6],
  spare: [0, 19.5],
}
const isLeft = (column: number) => column < size / 2

/** What never changes on the sticker: the outline of each part, the spare squares, and the way clear for the leaders. */
const OUTLINES = Object.fromEntries(PARTS.map((part) => [part, outlinePath(SQUARES[part], size)])) as Record<Part, string>
/** Each part is a plate of its own, and the switch prints it. */
const PRINTED = Object.fromEntries(PARTS.map((part) => [part, darkPath(modules, size, (square) => LAYERS[square] === part)])) as Record<Part, string>
const spares = (
  <>
    <path className="line-context" d={bordersPath(LAYERS.map((layer, square) => (layer === 'spare' ? String(square) : null)), size)} />
    <path className="dark" style={SOFT} d={darkPath(modules, size, (square) => SQUARES.spare.has(square))} />
  </>
)
const casing = (
  <path className="casing" d={NUMBERED.map((layer) => ENDS[layer]).map(([column, row]) => `M${isLeft(column) ? 0 : size} ${row}H${column}`).join('')} />
)

function captionOf({ on, last }: State, squares: number) {
  const key = partsCaption(on, last)
  switch (key) {
    case 'start':
      return words.caption.start(squares, TOTAL)
    case 'on':
      return words.caption.on[last!](SQUARES[last!].size)
    case 'off':
      return words.caption.off(words.parts[last!].toLowerCase(), SQUARES[last!].size)
    default:
      return words.caption[key]
  }
}

export default function FindTheParts() {
  const [state, dispatch] = useReducer(reduce, START)
  const { on, last } = state
  const isOn = (square: number) => on.has(LAYERS[square] as Part)
  const squares = PARTS.reduce((sum, part) => sum + (on.has(part) ? SQUARES[part].size : 0), 0)
  const fresh = last && on.has(last) ? last : null
  const names = (parts: readonly Part[]) => list(parts.map((part) => words.parts[part].toLowerCase()))

  return (
    <Figure
      number={2}
      title={words.title}
      caption={captionOf(state, squares)}
      captionRoom={[words.caption.start(SQUARES.message.size, TOTAL), words.caption.on.timing(SQUARES.timing.size)]}
      sayCaption
      description={words.description(
        size,
        names(PARTS.filter((part) => on.has(part))),
        names(PARTS.filter((part) => !on.has(part))),
      )}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <div className="switches">
          {PARTS.map((part, i) => (
            <Switch
              key={part}
              label={
                <>
                  <Balloon n={i + 1} /> {words.parts[part]}
                </>
              }
              on={on.has(part)}
              onChange={() => dispatch({ type: 'switch', part })}
            />
          ))}
        </div>
      }
      readouts={
        <>
          <Readout
            label={words.readouts.on}
            value={words.readouts.of(thousands(squares), thousands(TOTAL))}
            room={words.readouts.of(thousands(TOTAL), thousands(TOTAL))}
          />
          <Readout label={words.readouts.share} value={percent(squares, TOTAL)} room={percent(TOTAL - 1, TOTAL)} />
        </>
      }
      keyItems={NUMBERED.map((layer, i) => ({ mark: i + 1, text: words.key[layer] }))}
    >
      <Stage
        wide={{ height: 420 }}
        narrow={{ height: 308 }}
        art={({ name }) => {
          const { plate } = PLACES[name]
          return (
            <Sticker {...plate} size={size}>
              <path className="line-past" d={bordersPath(LAYERS.map((layer, square) => (isOn(square) ? null : layer)), size)} />
              {spares}
              {PARTS.map((part) => on.has(part) && <path key={part} className="line-detail" d={OUTLINES[part]} />)}
              {fresh && <path key={fresh} className="live" stroke="none" d={OUTLINES[fresh]} />}
              {fresh && <path d={OUTLINES[fresh]} />}
              {on.has('check') && (
                <Hatch name="check" kind="plain" scale={plate.side / (size + 8)}>
                  <path d={OUTLINES.check} />
                </Hatch>
              )}
              {PARTS.map((part) => on.has(part) && <path key={part} className="dark registers" d={PRINTED[part]} />)}
              {casing}
            </Sticker>
          )
        }}
        marks={({ name }) => {
          const { plate, balloons } = PLACES[name]
          const square = plate.side / (size + 8)
          return NUMBERED.map((layer, i) => {
            const [column, row] = ENDS[layer]
            const y = plate.y + (4 + row) * square
            return (
              <Callout
                key={layer}
                n={i + 1}
                at={{ x: balloons[isLeft(column) ? 0 : 1], y }}
                to={{ x: plate.x + (4 + column) * square, y }}
                area={layer === 'message' || layer === 'check'}
                name={words.parts[layer]}
                {...(name === 'narrow' ? { className: 'print' } : { plate: { ...plate, width: plate.side, height: plate.side } })}
              />
            )
          })
        }}
      />
    </Figure>
  )
}
