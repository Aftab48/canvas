import { describe, expect, it } from 'vitest'
import { ACTORS, pinCaption, pinCard, pinLockedAfter, pinProblem, type Actor } from '@/lib/upi'
import { upiPaymentFigure4 as words } from '@/strings/en'

const number = (actor: Actor) => `(${ACTORS.indexOf(actor) + 1})`

describe('what figure 4 says', () => {
  it('on the card and in the verdict, with the number of the party that has the key', () => {
    const says = (actor: Actor) => words.card[pinCard(actor)](number(pinLockedAfter(actor) ?? actor))
    expect(ACTORS.map((actor) => [says(actor), words.verdict[pinCard(actor)]])).toEqual([
      ['You typed it.', 'You know it'],
      ['Locked. Only (3) has the key to this one.', 'Can’t read it'],
      ['Opens it, then locks it again for (4).', 'Can read it'],
      ['Opens it and checks it.', 'Can read it, and checks it'],
      ['The PIN isn’t sent here.', 'Nothing to read'],
      ['The PIN isn’t sent here.', 'Nothing to read'],
    ])
  })

  it('in its caption: the whole point at rest, and the party under the lens after that', () => {
    expect(pinCaption('app', false)).toBe('start')
    expect(Object.keys(words.caption)).toEqual(['start', ...ACTORS.map((actor) => pinCaption(actor, true))])
  })

  it('under the field, where the warning stands whatever is typed', () => {
    const { ready, empty, length, notDigits } = words.field.help
    const helpFor = (typed: string) => words.field.help[pinProblem(typed) ?? 'ready']
    expect(['4926', '', '49261', '49a'].map(helpFor)).toEqual([ready, empty, length, notDigits])
    for (const help of [ready, empty, length, notDigits]) expect(help).toMatch(/ Don’t type your real PIN here\.$/)
  })

  it('on the phone: one dot for each digit', () => {
    expect([4, 6].map(words.dots)).toEqual(['••••', '••••••'])
  })
})
