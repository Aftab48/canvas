'use client'

import { Balloon } from '@/kit/Balloon'
import { Callout } from '@/kit/Callout'
import { Dimension } from '@/kit/Dimension'
import { Figure } from '@/kit/Figure'
import { dotsPath, type Point } from '@/kit/geometry'
import { Hatch } from '@/kit/Hatch'
import { Label } from '@/kit/Label'
import { Arrowhead, Cross, Disc, Mark, Tick } from '@/kit/Mark'
import { breakStrokes } from '@/kit/objects/breakStrokes'
import { Envelope } from '@/kit/objects/Envelope'
import { Padlock } from '@/kit/objects/Padlock'
import { Phone } from '@/kit/objects/Phone'
import { SoundArcs } from '@/kit/objects/SoundArcs'
import type { Way } from '@/kit/objects/ways'
import { Stage } from '@/kit/Stage'
import { vars } from '@/kit/style'

/** Every mark of the drawing language on one sheet, with nothing to operate. */

const lines = [
  { text: 'Object', className: undefined },
  { text: 'Detail', className: 'line-detail' },
  { text: 'Context', className: 'line-context' },
  { text: 'Past or hidden', className: 'line-past' },
  { text: 'Route', className: 'line-route' },
]
const hatches = ['fault', 'plain', 'ink'] as const
const ways: Way[] = ['subject', 'context', 'past', 'live']

/** A yellow card and a print, each with a leader that runs onto it from the page. */
const grounds = {
  wide: { card: { x: 690, y: 84, width: 72, height: 32 }, plate: { x: 690, y: 136, width: 72, height: 32 } },
  narrow: { card: { x: 236, y: 24, width: 72, height: 32 }, plate: { x: 236, y: 96, width: 72, height: 32 } },
}

/** A dimension line with its value beyond the end, and one that lies under a disc of the drawing. */
const lengths = {
  wide: { outside: { x: 24, y: 176 }, under: { x: 24, y: 208 }, disc: { cx: 40, cy: 208 } },
  narrow: { outside: { x: 256, y: 600 }, under: { x: 256, y: 628 }, disc: { cx: 272, cy: 628 } },
}

/** The foot of the sheet: kinds, words on dark and on yellow, a yellow line over print, letters in symbols. */
const looks = {
  wide: { kinds: { x: 40, y: 440 }, run: { x: 270, y: 440 }, dark: { x: 440, y: 440 }, large: { x: 520, y: 452 }, changed: { x: 640, y: 452 }, hub: { x: 750, y: 452 } },
  narrow: { kinds: { x: 24, y: 660 }, run: { x: 216, y: 660 }, dark: { x: 24, y: 708 }, large: { x: 92, y: 720 }, changed: { x: 188, y: 720 }, hub: { x: 276, y: 720 } },
}

export default function ReadTheMarks() {
  return (
    <Figure
      number={6}
      title="Read the marks"
      caption="Every line, mark and object that the figures share, at rest."
      description="A sheet of sample marks: five kinds of line, three kinds of hatching, ticks and crosses, dimension lines, callouts, the shared objects drawn in four ways, three kinds of square, and words on yellow and on dark."
      onReset={() => {}}
      keyItems={[
        { mark: [1, 4], text: 'Callouts: to an edge, to an area, bent, and beside its target' },
        {
          mark: (
            <Mark width={12} height={12}>
              <circle className="live" r={5} />
            </Mark>
          ),
          text: 'A drawn mark in the key',
        },
        { mark: 12, text: 'A balloon with two digits' },
      ]}
    >
      <Stage
        wide={{ height: 500 }}
        narrow={{ height: 760 }}
        art={({ name }) => {
          const isWide = name === 'wide'
          const hatchAt = (i: number): Point => (isWide ? { x: 300 + i * 64, y: 24 } : { x: 24 + i * 64, y: 180 })
          const phones = isWide ? { x: 80, y: 290, gap: 80 } : { x: 60, y: 440, gap: 80 }
          const things = isWide ? { x: 420, y: 300 } : { x: 60, y: 560 }
          const { kinds, dark, run } = looks[name]
          const { card, plate } = grounds[name]
          const stripe = `M${run.x + 12} ${run.y + 12}h96`
          return (
            <>
              {lines.map(({ text, className }, i) => (
                <path key={text} className={className} d={`M24 ${28 + i * 28}h100`} />
              ))}
              {hatches.map((kind, i) => (
                <g key={kind}>
                  <Hatch name={`sample-${kind}`} kind={kind}>
                    <rect {...hatchAt(i)} width={48} height={48} />
                  </Hatch>
                  <rect {...hatchAt(i)} width={48} height={48} />
                </g>
              ))}
              {ways.map((way, i) => (
                <Phone key={way} x={phones.x + i * phones.gap} y={phones.y} width={48} way={way} />
              ))}
              <Envelope x={things.x} y={things.y} />
              <Envelope x={things.x + 40} y={things.y} way="live" />
              <Padlock x={things.x + 80} y={things.y} />
              <Padlock x={things.x + 120} y={things.y} open />
              <circle cx={things.x + 170} cy={things.y} r={8} />
              <SoundArcs x={things.x + 178} y={things.y} />
              <path
                className="dots"
                style={vars({ '--dot': 'var(--dot-1)' })}
                d={dotsPath(Array.from({ length: 12 }, (_, i) => ({ x: things.x - 10 + i * 8, y: things.y + 34 })))}
              />
              <path
                className="dots"
                d={dotsPath(Array.from({ length: 6 }, (_, i) => ({ x: things.x + 110 + i * 14, y: things.y + 34 })))}
              />
              {isWide && <Phone x={810} y={290} width={100} />}
              {[1, 2, 3].map((kind, i) => (
                <rect key={kind} className={`kind-${kind}`} x={kinds.x + i * 32} y={kinds.y} width={24} height={24} />
              ))}
              <circle className="solid line-detail" cx={kinds.x + 44} cy={kinds.y + 12} r={4} />
              <path className="solid line-detail" d={`M${kinds.x + 68} ${kinds.y + 9}h16v6h-16z`} />
              <g className="print">
                <rect className="solid" x={run.x} y={run.y} width={120} height={24} />
                <path className="dark" d={[12, 24, 60, 72, 96].map((x) => `M${run.x + x} ${run.y}h12v24h-12z`).join('')} />
                <path className="line-live-edge" d={stripe} />
                <path className="line-live" d={stripe} />
                <rect className="dark" {...dark} width={24} height={24} />
              </g>
              <rect className="line-context" {...(isWide ? { x: 560, y: 24 } : { x: 244, y: 176 })} width={96} height={56} />
              <circle className="solid" {...lengths[name].disc} r={8} />
              <rect className="live" {...card} />
              <g className="print">
                <rect className="solid" {...plate} />
                <path className="dark" d={`M${plate.x + 24} ${plate.y + 8}h12v16h-12z`} />
                <path className="dark dark-soft" d={`M${plate.x + 48} ${plate.y + 8}h12v16h-12z`} />
              </g>
            </>
          )
        }}
        marks={({ name }) => {
          const isWide = name === 'wide'
          const signs = isWide ? { x: 312, y: 104 } : { x: 36, y: 252 }
          const sizes = isWide ? { x: 300, y: 150 } : { x: 24, y: 300 }
          const box = isWide ? { x: 560, y: 24 } : { x: 244, y: 176 }
          const { kinds, dark, large, changed, hub } = looks[name]
          const { card, plate } = grounds[name]
          const { outside, under } = lengths[name]
          return (
            <>
              {lines.map(({ text }, i) => (
                <Label key={text} at={{ x: 136, y: 28 + i * 28 }} anchor="start">
                  {text}
                </Label>
              ))}
              <Arrowhead at={{ x: 124, y: 140 }} from={{ x: 24, y: 140 }} />
              <Cross at={isWide ? { x: 324, y: 48 } : { x: 48, y: 204 }} size={24} casing />
              <Tick at={signs} />
              <Tick at={{ x: signs.x + 28, y: signs.y }} size={12} />
              <Tick at={{ x: signs.x + 60, y: signs.y }} size={24} />
              <Cross at={{ x: signs.x + 92, y: signs.y }} />
              <Cross at={{ x: signs.x + 116, y: signs.y }} size={12} casing />
              <Mark at={{ x: signs.x + 150, y: signs.y }} width={24} height={24}>
                <circle className="live" r={11.25} />
                <path className="on-signal" d={breakStrokes} />
              </Mark>
              <Dimension from={sizes} to={{ x: sizes.x + 160, y: sizes.y }}>
                35 km
              </Dimension>
              <Dimension from={{ x: sizes.x + (isWide ? 230 : 210), y: sizes.y }} to={{ x: sizes.x + (isWide ? 250 : 230), y: sizes.y }}>
                150 m
              </Dimension>
              <Dimension from={{ x: sizes.x, y: sizes.y + 32 }} to={{ x: sizes.x + 110, y: sizes.y + 60 }} reach>
                9 m
              </Dimension>
              <Dimension from={{ x: sizes.x + 200, y: sizes.y + 24 }} to={{ x: sizes.x + 200, y: sizes.y + 74 }} reach>
                30 m short
              </Dimension>
              <Dimension from={outside} to={{ x: outside.x + 56, y: outside.y }} outside>
                8 m
              </Dimension>
              <Dimension from={under} to={{ x: under.x + 88, y: under.y }} className="under-art">
                12 m
              </Dimension>
              <Callout n={1} at={{ x: box.x - 28, y: box.y + 28 }} to={{ x: box.x, y: box.y + 28 }} />
              <Callout n={2} at={{ x: box.x + 60, y: box.y + 84 }} to={{ x: box.x + 32, y: box.y + 32 }} area />
              <Callout
                n={3}
                at={isWide ? { x: 700, y: 40 } : { x: 338, y: 330 }}
                to={isWide ? { x: 656, y: 70 } : { x: 330, y: 232 }}
                name="Named in the wide drawing only"
                wrap={120}
              />
              <Callout n={4} to={isWide ? { x: 834, y: 200 } : { x: 324, y: 400 }} offset={[20, 20]} gap={6} />
              <Mark at={isWide ? { x: 834, y: 200 } : { x: 324, y: 400 }} width={12} height={12}>
                <circle className="solid" r={5.25} />
              </Mark>
              {isWide ? (
                <Callout at={{ x: 790, y: 100 }} to={{ x: 702, y: 100 }} area signal={card} name="On yellow" />
              ) : (
                <Callout at={{ x: 272, y: 72 }} to={{ x: 272, y: 34 }} area signal={card} name="On yellow" />
              )}
              <Callout n={6} at={{ x: plate.x + 100, y: plate.y + 16 }} to={{ x: plate.x + 12, y: plate.y + 16 }} area casing plate={plate} name="Over print" />
              <Label at={isWide ? { x: 80, y: 382 } : { x: 60, y: 500 }}>Subject</Label>
              <Label at={isWide ? { x: 160, y: 382 } : { x: 140, y: 500 }} soft>
                Context
              </Label>
              <Label at={isWide ? { x: 240, y: 382 } : { x: 220, y: 508 }} soft>
                {'Never\nreached'}
              </Label>
              <Label at={isWide ? { x: 320, y: 290 } : { x: 300, y: 440 }} className="on-signal" strong>
                Paid
              </Label>
              <Label at={isWide ? { x: 320, y: 382 } : { x: 300, y: 500 }}>Changed</Label>
              <Label at={isWide ? { x: 420, y: 382 } : { x: 60, y: 622 }} anchor="start">
                <Balloon n={5} /> A balloon and its name in one label
              </Label>
              {isWide && (
                <Label at={{ x: 810, y: 290 }} bare>
                  {'Large, with\na screen'}
                </Label>
              )}
              <Label at={{ x: kinds.x + 104, y: kinds.y + 12 }} anchor="start">
                Three kinds
              </Label>
              <Label at={{ x: dark.x + 12, y: dark.y + 12 }} className="print on-dark">
                1
              </Label>
              <Label at={large} large>
                A quill
              </Label>
              <Label at={changed} live>
                Just changed
              </Label>
              <Mark at={hub} width={24} height={24}>
                <circle className="solid" r={11.25} />
                <text>A</text>
              </Mark>
              <Mark at={hub} dx={32} width={24} height={24}>
                <circle className="live" r={11.25} />
                <g className="on-signal">
                  <text>B</text>
                </g>
              </Mark>
              <span className="stage-mark" style={vars(isWide ? { '--x': 660, '--y': 300 } : { '--x': 300, '--y': 560 })} aria-hidden="true">
                <Disc>
                  <path d="M-6 0H6M0 -6V6" />
                </Disc>
              </span>
            </>
          )
        }}
      />
    </Figure>
  )
}
