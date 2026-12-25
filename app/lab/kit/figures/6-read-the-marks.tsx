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

export default function ReadTheMarks() {
  return (
    <Figure
      number={6}
      title="Read the marks"
      caption="Every line, mark and object that the figures share, at rest."
      description="A sheet of sample marks: five kinds of line, three kinds of hatching, ticks and crosses, dimension lines, callouts, and the shared objects drawn in four ways."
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
        wide={{ height: 420 }}
        narrow={{ height: 640 }}
        art={({ name }) => {
          const isWide = name === 'wide'
          const hatchAt = (i: number): Point => (isWide ? { x: 300 + i * 64, y: 24 } : { x: 24 + i * 64, y: 180 })
          const phones = isWide ? { x: 80, y: 290, gap: 80 } : { x: 60, y: 440, gap: 80 }
          const things = isWide ? { x: 420, y: 300 } : { x: 60, y: 560 }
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
              <rect className="line-context" {...(isWide ? { x: 560, y: 24 } : { x: 244, y: 176 })} width={96} height={56} />
            </>
          )
        }}
        marks={({ name }) => {
          const isWide = name === 'wide'
          const signs = isWide ? { x: 312, y: 104 } : { x: 36, y: 252 }
          const sizes = isWide ? { x: 300, y: 150 } : { x: 24, y: 300 }
          const box = isWide ? { x: 560, y: 24 } : { x: 244, y: 176 }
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
