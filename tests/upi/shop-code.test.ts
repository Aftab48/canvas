import { describe, expect, it } from 'vitest'
import { encode } from '@/lib/qr'
import {
  CODE_LIMITS,
  codeCaption,
  codeProblems,
  codeWarning,
  cutToFit,
  keepText,
  linkPieces,
  SAMPLE_LINK,
  SHOP_CODE,
  toLink,
  type LinkFields,
} from '@/lib/upi'
import { upiPaymentFigure2 } from '@/strings/en'

const FIELDS = ['pa', 'pn', 'am'] as const

const linkOf = (fields: Partial<LinkFields> = {}) => {
  const result = toLink({ ...SAMPLE_LINK, ...fields })
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result
}
const problemsOf = (fields: Partial<LinkFields>) => codeProblems(toLink({ ...SAMPLE_LINK, ...fields }), true)

describe('the link in four pieces', () => {
  it('has no fourth without an amount', () => {
    expect(linkPieces(linkOf().link)).toEqual({
      start: 'upi://pay?',
      pa: 'pa=meenastores@examplepay&',
      pn: 'pn=Meena%20Stores',
      am: null,
    })
    expect(linkPieces(linkOf({ am: '180' }).link)).toMatchObject({ pn: 'pn=Meena%20Stores&', am: 'am=180.00&cu=INR' })
  })

  it('is the whole link again when they are joined, also with signs in the name that mean something in a link', () => {
    for (const pn of ['Tea & rusk?', 'a=b&am=1', 'म&म', '?', '100%'])
      for (const am of ['', '7']) {
        const { link, parts } = linkOf({ pn, am })
        const pieces = linkPieces(link)
        expect(pieces.start + pieces.pa + pieces.pn + (pieces.am ?? '')).toBe(link)
        expect(pieces.pn.replace(/&$/, '')).toBe(`pn=${parts[1]!.encoded}`)
      }
  })

  it('loses the middle of a piece that is too wide, and leaves the others alone', () => {
    expect(cutToFit('pa=meenastores@examplepay&', 35)).toBe('pa=meenastores@examplepay&')
    expect(cutToFit(`pn=${'%E0%A4%AE'.repeat(8)}&`, 35)).toMatch(/^pn=%E0.*….*%AE&$/)
    // The wider the letters, the fewer stay. No letter is cut in half.
    const [wide, plain] = ['W', 'n'].map((letter) => cutToFit(letter.repeat(60), 35).length)
    expect(plain).toBe(34)
    expect(wide).toBeLessThan(plain!)
    expect(cutToFit('😀'.repeat(40), 6)).toBe('😀😀…😀😀')
  })
})

describe('what the three fields keep, and what can be wrong with them', () => {
  it('takes no more than there is room for, and no space in an address or an amount', () => {
    expect(keepText('pa', ' meena stores@examplepay ')).toBe('meenastores@examplepay')
    expect(keepText('am', '1 000')).toBe('1000')
    expect(keepText('pn', ' Meena  Stores ')).toBe(' Meena  Stores ')
    for (const field of FIELDS) expect(keepText(field, 'x'.repeat(99))).toHaveLength(CODE_LIMITS[field])
  })

  it('has one problem for each field that is wrong, in the order of the link', () => {
    expect(problemsOf({})).toEqual([])
    expect(problemsOf({ pa: '', pn: ' ', am: '1,000' })).toEqual([
      { field: 'pa', problem: 'noAddress' },
      { field: 'pn', problem: 'noName' },
      { field: 'am', problem: 'notANumber' },
    ])
    expect(problemsOf({ pa: 'meena' })).toEqual([{ field: 'pa', problem: 'badAddress' }])
    expect(problemsOf({ pn: '\ud83c' })).toEqual([{ field: 'pn', problem: 'badText' }])
    expect(problemsOf({ am: '0' })).toEqual([{ field: 'am', problem: 'notPositive' }])
    expect(problemsOf({ am: '1.005' })).toEqual([{ field: 'am', problem: 'tooManyDecimals' }])
  })

  it('blames the name for a link that does not fit, because plain letters fit with any address and any amount', () => {
    const { ok } = encode(linkOf({ pa: `${'a'.repeat(33)}@bcdefg`, pn: 'W'.repeat(24), am: '9'.repeat(9) }).link, SHOP_CODE)
    expect(ok).toBe(true)
    const hindi = linkOf({ pn: 'मीना स्टोर्स' })
    expect(codeProblems(hindi, encode(hindi.link, SHOP_CODE).ok)).toEqual([{ field: 'pn', problem: 'tooBig' }])
  })

  it('has room for as many letters as the hint says, and for fewer in Hindi or Bengali, even with the shortest address', () => {
    const fits = (pn: string) => encode(linkOf({ pa: 'a@b', pn }).link, SHOP_CODE).ok
    expect(upiPaymentFigure2.hint.pn).toContain(`Up to ${CODE_LIMITS.pn} letters`)
    expect(['a', 'म', 'ম'].map((letter) => fits(letter.repeat(CODE_LIMITS.pn)))).toEqual([true, false, false])
  })
})

describe('the words of figure 2', () => {
  const { caption } = upiPaymentFigure2

  it('has a caption for the start, for each field, for no amount and for a mistake', () => {
    expect(codeCaption(null, true, false)).toBe('start')
    expect(FIELDS.map((field) => codeCaption(field, true, true))).toEqual(['pa', 'pn', 'amount'])
    expect(FIELDS.map((field) => codeCaption(field, true, false))).toEqual(['pa', 'pn', 'noAmount'])
    expect(FIELDS.map((field) => codeCaption(field, false, true))).toEqual(['problem', 'problem', 'problem'])
    expect(Object.keys(caption).sort()).toEqual(['amount', 'noAmount', 'pa', 'pn', 'problem', 'start'])
  })

  it('says that the shop does not exist only while its address is the invented one', () => {
    expect([SAMPLE_LINK.pa, 'asha@examplepay'].map(codeWarning)).toEqual(['invented', 'typed'])
  })
})
