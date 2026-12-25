'use client'

import { useMemo, useReducer } from 'react'
import { Callout } from '@/kit/Callout'
import { Figure } from '@/kit/Figure'
import { fmt, thousands } from '@/kit/format'
import { pathOf, type Point } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { figureId } from '@/kit/ids'
import { Label } from '@/kit/Label'
import { Arrowhead } from '@/kit/Mark'
import { darkPath, Sticker } from '@/kit/objects/Sticker'
import { Readout } from '@/kit/Readout'
import { Stage } from '@/kit/Stage'
import { Stepper } from '@/kit/Stepper'
import { TextField } from '@/kit/TextField'
import {
  decode,
  encode,
  freshParts,
  gridAt,
  placementPath,
  plainText,
  spellingCaption,
  stepOf,
  toBits,
  versionInfo,
  type BitPart,
  type BitStream,
  type QrCode,
  type Spelling,
  type SpellingStep,
} from '@/lib/qr'
import { qrCodeFigure3 as words } from '@/strings/en'
import { outlinePath, trackOf } from './outline'
import { SOFT } from './print'

interface State extends Spelling {
  /** Where the last action started from, or null at rest. */
  before: Spelling | null
  /** How many times in a row something the reader typed had to be left out. */
  dropped: number
}

type Action = { type: 'type'; input: string } | { type: 'step'; to: number } | { type: 'reset' }

const START: State = { text: words.start, step: 1, before: null, dropped: 0 }

function reduce({ text, step, dropped }: State, action: Action): State {
  switch (action.type) {
    case 'reset':
      return START
    case 'type': {
      const typed = plainText(action.input)
      return { text: typed.text, step: 2, before: { text, step }, dropped: typed.dropped ? dropped + 1 : 0 }
    }
    case 'step':
      return { text, step: action.to as SpellingStep, before: { text, step }, dropped }
  }
}

/** Version 1 at level L: its squares a side, the characters it has room for, and the squares of the bits in order. */
const { size: SIZE, capacity: MOST } = versionInfo(1, 'L')
const PATH = placementPath(1)
const DATA = new Set(PATH)
/** The header, and the eight squares behind it that hold the first character of any text. */
const HEADER = PATH.slice(0, 12)
const FIRST = PATH.slice(12, 20)
/** Where those eight lie in a block of their own, two squares wide and four tall. */
const BLOCK = FIRST.map((square) => ({ x: (square % SIZE) - 19, y: Math.floor(square / SIZE) - 11 }))

const PLACES = {
  narrow: {
    cells: { x: 10, y: 12, width: 20, height: 24 },
    plate: { x: 10, y: 60, side: 232 },
    block: { x: 274, y: 108, square: 32 },
    byte: { at: { x: 306, y: 72 }, anchor: 'middle' },
    bits: { at: { x: 306, y: 92 }, anchor: 'middle' },
  },
  wide: {
    cells: { x: 432, y: 52, width: 24, height: 28 },
    plate: { x: 24, y: 26, side: 348 },
    block: { x: 432, y: 160, square: 40 },
    byte: { at: { x: 432, y: 116 }, anchor: 'start' },
    bits: { at: { x: 568, y: 116 }, anchor: 'start' },
  },
} as const

/** From squares of the code to a place on the drawing. */
const placeOn = ({ x, y, side }: Point & { side: number }, column: number, row: number) => ({
  x: x + ((4 + column) * side) / (SIZE + 8),
  y: y + ((4 + row) * side) / (SIZE + 8),
})

/** The two lines from the first character on the grid to the large drawing of it: whole, and as far as the sticker goes. */
function detailLines({ plate, block }: (typeof PLACES)['narrow' | 'wide']) {
  const edge = plate.x + plate.side
  const lines = [0, 4].map((row) => [placeOn(plate, SIZE, 11 + row), { x: block.x, y: block.y + row * block.square }] as const)
  const cut = lines.map(([from, to]) => [from, { x: edge, y: from.y + ((to.y - from.y) * (edge - from.x)) / (to.x - from.x) }])
  return [lines, cut].map((pairs) => pairs.map(pathOf).join(''))
}

const squaresOf = (parts: readonly BitPart[]) => new Set(parts.flatMap(({ squares }) => squares))

/** A text as bits, and as a finished code. */
function spell(text: string) {
  const stream = toBits(text)
  const code = encode(text, { version: 1, level: 'L' })
  if (!stream.ok || !code.ok) throw new Error('What plainText lets through should fit')
  return { stream, code }
}

/** How much of that is on the grid. */
function lay({ text, step, before }: State, stream: BitStream, code: QrCode) {
  const { parts } = stream
  const fresh = freshParts(parts, before, { text, step })
  const laid = squaresOf(parts.filter((part) => stepOf(part) <= step))
  return {
    laid,
    grid: gridAt(step, stream, code),
    rest: PATH.slice(laid.size),
    /** The squares of this step, and those that the last action laid. */
    added: squaresOf(parts.filter((part) => stepOf(part) === step)),
    fresh: squaresOf(fresh),
    /** The characters that typing has changed. A step lays characters too, but it changes none. */
    typed: new Set(before && before.text !== text ? fresh.map(({ characterIndex }) => characterIndex) : []),
  }
}

function captionOf(step: SpellingStep, stream: BitStream) {
  const all = (kind: BitPart['kind']) => stream.parts.filter((part) => part.kind === kind)
  const key = spellingCaption(step, stream)
  switch (key) {
    case 'first': {
      const { character, value } = all('character')[0]!
      return words.caption.first(character!, value)
    }
    case 'letters':
      return words.caption.letters(stream.characterCount, squaresOf(all('character')).size)
    case 'padding':
      return words.caption.padding(all('padding').length)
    default:
      return words.caption[key]
  }
}

export default function SpellItInSquares() {
  const [state, dispatch] = useReducer(reduce, START)
  const { text, step, dropped } = state
  // Trying the eight masks is more than half the work of a render, and a step needs no new code.
  const { stream, code } = useMemo(() => spell(text), [text])
  const { parts, bits, characterCount } = stream
  const { laid, grid, rest, added, fresh, typed } = lay(state, stream, code)
  const first = parts.find(({ characterIndex }) => characterIndex === 0)
  const isFinished = step === 5
  /** What a reader makes of the squares as they stand, which is nothing before the last step. */
  const read = decode(grid)
  const track = trackOf(rest, SIZE)
  /** The way that the bits of the last action take, which is the way they are seen to come. */
  const laying = pathOf(trackOf(PATH.filter((square) => fresh.has(square)), SIZE))
  const digits = first && [first.start, first.start + 4].map((start) => bits.subarray(start, start + 4).join('')).join(' ')
  /** Whether the squares that are drawn large still stand on the grid like that. */
  const isOnGrid = !isFinished && (first !== undefined || step < 3)
  const isDarkInBlock = BLOCK.map((_, i) => first !== undefined && bits[first.start + i] === 1)

  return (
    <Figure
      number={3}
      title={words.title}
      caption={captionOf(step, stream)}
      captionRoom={[words.caption.mask, words.caption.letters(MOST, MOST * 8)]}
      say={dropped ? words.field.dropped : undefined}
      sayKey={dropped}
      sayCaption
      description={[
        words.description.text(text),
        first && words.description.byte(first.character!, first.value, digits!),
        isFinished ? words.description.finished : words.description.code(laid.size, PATH.length),
        rest.length > 0 && words.description.path,
      ]
        .filter(Boolean)
        .join(' ')}
      onReset={() => dispatch({ type: 'reset' })}
      controls={
        <>
          <TextField
            label={words.field.label}
            value={text}
            hint={dropped ? words.field.dropped : words.field.hint}
            room={words.field.dropped}
            // Without it a letter in the middle of a full text would push out the last one.
            maxLength={MOST}
            onChange={(input) => dispatch({ type: 'type', input })}
          />
          {/* The key stops Play when the reader types. */}
          <Stepper key={text} count={5} step={step} onStep={(to) => dispatch({ type: 'step', to })} />
        </>
      }
      readouts={
        <>
          {/* Seventeen wide letters without a space would run out of the column, and two spaces would print as one. */}
          <div style={{ flexBasis: '100%', overflowWrap: 'anywhere', whiteSpace: 'pre-wrap' }}>
            <Readout
              value={read.ok ? words.verdict.reads(read.text) : words.verdict.unfinished}
              tone={read.ok && read.text === text ? 'pass' : undefined}
              room={words.verdict.reads('W'.repeat(MOST))}
            />
          </div>
          <Readout
            label={words.readouts.characters}
            value={words.readouts.of(thousands(characterCount), thousands(MOST))}
            room={words.readouts.of(thousands(MOST), thousands(MOST))}
          />
          <Readout
            label={words.readouts.laid}
            value={words.readouts.of(thousands(laid.size), thousands(PATH.length))}
            room={words.readouts.of(thousands(PATH.length), thousands(PATH.length))}
          />
        </>
      }
      keyItems={[
        { mark: 1, text: words.key.header },
        { mark: 2, text: words.key.path, gone: rest.length === 0 },
      ]}
    >
      <Stage
        wide={{ height: 400 }}
        narrow={{ height: 304 }}
        print={isFinished}
        art={({ name }) => {
          const { cells, plate, block } = PLACES[name]
          const [whole, onPlate] = detailLines(PLACES[name])
          const detail = isOnGrid ? 'line-detail' : 'line-past'
          const cellsWhere = (isIn: (i: number) => boolean) =>
            Array.from({ length: MOST }, (_, i) =>
              isIn(i) ? `M${cells.x + i * cells.width} ${cells.y}h${cells.width}v${cells.height}h${-cells.width}z` : '',
            ).join('')
          const spacesWhere = (isIn: (i: number) => boolean) =>
            Array.from(text, (character, i) =>
              character === ' ' && isIn(i) ? `M${cells.x + (i + 0.5) * cells.width - 5} ${cells.y + cells.height - 10}v4h10v-4` : '',
            ).join('')
          const darkBits = BLOCK.map(({ x, y }, i) => (isDarkInBlock[i] ? `M${x} ${y}h1v1h-1z` : '')).join('')
          return (
            <>
              <path className="line-context" d={cellsWhere((i) => i >= characterCount)} />
              <path className="line-detail" d={cellsWhere((i) => i < characterCount)} />
              <path className="live" d={cellsWhere((i) => typed.has(i))} />
              <path d={cellsWhere((i) => i === 0)} />
              <path className="line-detail" d={spacesWhere((i) => !typed.has(i))} />
              <path className="line-detail on-signal" d={spacesWhere((i) => typed.has(i))} />

              <path className={detail} d={whole} />
              <Sticker {...plate} size={SIZE}>
                {isFinished ? (
                  <path className="dark" d={darkPath(grid, SIZE)} />
                ) : (
                  <>
                    <path className="dark" style={SOFT} d={darkPath(grid, SIZE, (square) => !DATA.has(square))} />
                    <path className="line-context" d={outlinePath(new Set(rest), SIZE)} />
                    <path className="dark" d={darkPath(grid, SIZE, (square) => DATA.has(square) && !fresh.has(square))} />
                    <mask id={figureId(3, 'laying', name)} maskUnits="userSpaceOnUse" x={0} y={0} width={SIZE} height={SIZE} style={{ maskType: 'alpha' }}>
                      <path key={`${text} ${step}`} className="laying" strokeWidth={2} pathLength={1} d={laying} />
                    </mask>
                    <g mask={fresh.size ? `url(#${figureId(3, 'laying', name)})` : undefined}>
                      <path className="live" d={outlinePath(fresh, SIZE)} />
                      {step === 4 && (
                        <Hatch name="check" kind="plain" scale={fmt(plate.side / (SIZE + 8))}>
                          <path d={outlinePath(added, SIZE)} />
                        </Hatch>
                      )}
                      <path className="dark" d={darkPath(grid, SIZE, (square) => fresh.has(square))} />
                    </g>
                    <path className="line-detail" d={outlinePath(laid, SIZE) + outlinePath(new Set(HEADER), SIZE)} />
                    <path d={outlinePath(added, SIZE) + (isOnGrid ? outlinePath(new Set(FIRST), SIZE) : '')} />
                    <path className="line-route" d={pathOf(track)} />
                  </>
                )}
              </Sticker>
              <g className="print">
                <path className={detail} d={onPlate} />
                <g transform={`translate(${block.x} ${block.y}) scale(${block.square})`}>
                  <path className={typed.has(0) ? 'live' : 'solid'} d="M0 0h2v4h-2z" />
                  <path className="line-detail" d="M1 0v4M0 1h2M0 2h2M0 3h2" />
                  <path className="dark" d={darkBits} />
                  {/* The edges of the dark ones, so that two of them side by side are still two. */}
                  <path className="line-detail on-dark" d={darkBits} />
                  <path d="M0 0h2v4h-2z" />
                </g>
              </g>
            </>
          )
        }}
        marks={({ name }) => {
          const { cells, plate, block, byte, bits: bitsLabel } = PLACES[name]
          const [turn, end] = track.slice(-2).map(({ x, y }) => placeOn(plate, x, y))
          return (
            <>
              {Array.from(text, (character, i) => (
                <Label
                  key={i}
                  at={{ x: cells.x + (i + 0.5) * cells.width, y: cells.y + cells.height / 2 }}
                  className={typed.has(i) ? 'on-signal' : undefined}
                  bare
                >
                  {character}
                </Label>
              ))}
              {first && (
                <>
                  <Label {...byte}>{words.byte(first.character!, first.value)}</Label>
                  <Label {...bitsLabel}>{digits}</Label>
                  {BLOCK.map(({ x, y }, i) => (
                    <Label
                      key={i}
                      at={{ x: block.x + (x + 0.5) * block.square, y: block.y + (y + 0.5) * block.square }}
                      className={isDarkInBlock[i] ? 'print on-dark' : 'print'}
                      bare
                    >
                      {i + 1}
                    </Label>
                  ))}
                </>
              )}
              {name === 'wide' && (
                <>
                  <Label at={{ x: cells.x, y: 36 }} anchor="start">
                    {words.text}
                  </Label>
                  <Label at={{ x: bitsLabel.at.x, y: block.y + 2 * block.square }} anchor="start">
                    {words.order}
                  </Label>
                </>
              )}
              {end && <Arrowhead at={end} from={turn!} className="line-detail print" />}
              <Callout n={1} at={placeOn(plate, 23, 18)} to={placeOn(plate, SIZE, 18)} className="print" />
              {end && <Callout n={2} at={placeOn(plate, 10, 23)} to={placeOn(plate, 10, 20.5)} className="print" />}
            </>
          )
        }}
      />
    </Figure>
  )
}
