import { describe, expect, it } from 'vitest'
import { checkCss, checkMdx, checkTsx } from '../scripts/lint-tokens.mjs'

const css = (declaration: string) => checkCss(`.a {\n  ${declaration};\n}`).map((p) => p.message.split(' in ')[0])
const tsx = (source: string) => checkTsx(source).map((p) => p.message.split(' in ')[0])

describe('CSS outside tokens.css', () => {
  it.each([
    ['color: red', 'raw colour'],
    ['color: rgb(0 0 0 / 50%)', 'raw colour'],
    ['border: 1px solid #16263A', 'raw colour'],
    ['background: color-mix(in srgb, var(--ink) 50%, var(--paper))', 'raw colour'],
    ['color: var(--ink, black)', 'raw colour'],
    ['--local: tomato', 'raw colour'],
    ['transition: opacity 200ms', 'raw duration'],
    ['animation-delay: .5s', 'raw duration'],
    ['transition: opacity var(--t-quick) ease-out', 'raw easing'],
    ['transition-timing-function: cubic-bezier(0.2, 0, 0, 1)', 'raw easing'],
    ['font-family: Barlow, sans-serif', 'raw font family'],
    ['font-size: 14px', 'raw font size'],
    ['font-size: 1.2em', 'raw font size'],
    ['font: 400 19px/30px Literata', 'raw font'],
  ])('catches %s', (declaration, message) => {
    expect(css(declaration)).toEqual([message])
  })

  it.each([
    'color: var(--ink)',
    'color: currentColor',
    'background: transparent',
    'border: none',
    'color: inherit',
    'border: var(--rule) solid var(--ink)',
    'transition: opacity var(--t-quick) var(--ease)',
    'font: var(--font-body)',
    'font-family: var(--serif)',
    'font-size: calc(var(--size-body) * 2)',
    'font-size: inherit',
    'content: "red, 200ms"',
    'background: url("/red.svg")',
    'grid-area: tan',
    'margin: 0 auto',
    'aspect-ratio: 880 / 400',
  ])('allows %s', (declaration) => {
    expect(css(declaration)).toEqual([])
  })

  it('ignores comments, selectors and the family named by @font-face', () => {
    expect(checkCss('/* red */ a:hover, #fade .red { margin: 0 }')).toEqual([])
    expect(checkCss('@font-face { font-family: "Literata"; src: url(l.woff2) }')).toEqual([])
  })

  it('looks inside media queries and nested rules, and reports the line', () => {
    const source = '@media (width >= 700px) {\n  .a {\n    margin: 0;\n    &:hover { color: red }\n  }\n}'
    expect(checkCss(source)).toEqual([{ line: 4, message: 'raw colour in "color: red"' }])
  })
})

describe('TSX', () => {
  it.each([
    [`<p style={{ color: '#ff0000' }} />`, 'raw colour'],
    [`<circle fill="#000" />`, 'raw colour'],
    [`<circle fill="white" />`, 'raw colour'],
    [`<line stroke={on ? 'red' : 'none'} />`, 'raw colour'],
    [`<p style={{ backgroundColor: 'rgb(0, 0, 0)' }} />`, 'raw colour'],
    [`const INK = '#16263a'`, 'raw colour'],
    [`context.fillStyle = 'black'`, 'raw colour'],
    [`<text fontSize={13} />`, 'raw font size'],
    [`<text fontFamily="Barlow" />`, 'raw font family'],
    [`context.font = '13px Barlow'`, 'raw font'],
    [`<p style={{ transition: 'opacity 200ms' }} />`, 'raw duration'],
    ['<p style={{ transition: `${name} 200ms` }} />', 'raw duration'],
    [`<animate dur="2s" />`, 'raw duration'],
    [`node.animate(frames, { duration: 200 })`, 'raw duration'],
    [`node.animate(frames, { duration, easing: 'ease' })`, 'raw easing'],
  ])('catches %s', (source, message) => {
    expect(tsx(source)).toEqual([message])
  })

  it.each([
    `<circle fill="var(--signal)" />`,
    `<circle fill="none" stroke="currentColor" />`,
    `<circle fill="transparent" />`,
    `<p style={{ color: 'inherit', transition: 'opacity var(--t-quick) var(--ease)' }} />`,
    `<text style={{ fontSize: 'var(--size-label)' }} />`,
    `<circle fill="url(#hatch)" />`,
    `<a href="#fade">red</a>`,
    `<p className="red" title="It takes 200ms" />`,
    `const call = { duration: 200, colour: 'red' }`,
  ])('allows %s', (source) => {
    expect(tsx(source)).toEqual([])
  })
})

describe('MDX', () => {
  it('refuses inline styling in an essay', () => {
    expect(checkMdx('Some words.\n\n<p style={{ margin: 0 }}>Hi</p>')).toHaveLength(1)
    expect(checkMdx('The style is plain, and #fff is a colour.')).toEqual([])
  })
})
