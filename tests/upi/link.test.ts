import { describe, expect, it } from 'vitest'
import { LINK_LIMITS, SAMPLE_LINK, toLink } from '@/lib/upi'
import type { LinkFields } from '@/lib/upi'

const shop = { pa: 'meenastores@examplepay', pn: 'Meena Stores' }
const link = (extra: Partial<LinkFields> = {}) => {
  const result = toLink({ ...shop, ...extra })
  if (!result.ok) throw new Error(JSON.stringify(result.problems))
  return result.link
}
const problems = (extra: Partial<LinkFields>) => {
  const result = toLink({ ...shop, ...extra })
  return result.ok ? [] : result.problems.map(({ field, reason }) => `${field} ${reason}`)
}

describe('the test vectors in the notes', () => {
  it('address and name', () => {
    expect(link()).toBe('upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores')
    expect(SAMPLE_LINK).toEqual(shop)
  })
  it('with an amount', () => {
    expect(link({ am: 180 })).toBe('upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores&am=180.00&cu=INR')
  })
  it('with a note as well', () => {
    expect(link({ am: 180, tn: 'Tea & rusk' })).toBe(
      'upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores&tn=Tea%20%26%20rusk&am=180.00&cu=INR',
    )
  })
  it.each([
    [{ pa: '' }, 'pa missing'],
    [{ pn: '' }, 'pn missing'],
    [{ pa: 'meena stores@examplepay' }, 'pa badAddress'],
    [{ am: 0 }, 'am notPositive'],
    [{ am: -1 }, 'am notPositive'],
    [{ am: 'ten' }, 'am notANumber'],
    [{ am: 1.005 }, 'am tooManyDecimals'],
    [{ tn: 'a'.repeat(51) }, 'tn tooLong'],
  ])('rejects %o', (extra, problem) => {
    expect(problems(extra)).toEqual([problem])
  })
})

describe('what goes in the link', () => {
  it('keeps the recommended order and leaves out what is empty', () => {
    expect(link({ mc: '5411', tr: 'BILL7', tn: 'Tea', am: '20' })).toBe(
      'upi://pay?pa=meenastores@examplepay&pn=Meena%20Stores&mc=5411&tr=BILL7&tn=Tea&am=20.00&cu=INR',
    )
    expect(link({ mc: '', tr: null, tn: undefined, am: '' })).toBe(link())
  })

  it('escapes what would break the link apart, and never writes a plus or a bare percent', () => {
    expect(link({ tn: 'a&b=c#d%e+f g?@' })).toContain('&tn=a%26b%3Dc%23d%25e%2Bf%20g%3F%40')
  })

  it('writes other scripts as UTF-8 bytes', () => {
    // म is U+092E, which is E0 A4 AE in UTF-8.
    expect(link({ pn: 'म' })).toBe('upi://pay?pa=meenastores@examplepay&pn=%E0%A4%AE')
    expect(link({ pn: 'मीना स्टोर्स', tn: '🍵' })).toMatch(/^[\x21-\x7e]+$/)
  })

  it('can be read back by a standard parser', () => {
    const fields = { pn: 'Meena & Sons = 100% + tea #1', tn: 'चाय / rusk', tr: 'A-1/2' }
    const query = new URLSearchParams(link({ ...fields, am: 7 }).split('?')[1])
    expect(Object.fromEntries(query)).toEqual({ pa: shop.pa, ...fields, am: '7.00', cu: 'INR' })
  })

  it('returns the parts the link is made of, and says who sets the amount', () => {
    const result = toLink({ ...shop, am: 180 })
    expect(result).toMatchObject({ ok: true, amountFixed: true })
    if (!result.ok) return
    expect(result.parts.map(({ key, value }) => [key, value])).toEqual([
      ['pa', 'meenastores@examplepay'],
      ['pn', 'Meena Stores'],
      ['am', '180.00'],
      ['cu', 'INR'],
    ])
    expect(`upi://pay?${result.parts.map(({ key, encoded }) => `${key}=${encoded}`).join('&')}`).toBe(result.link)
    expect(toLink(shop)).toMatchObject({ ok: true, amountFixed: false })
  })
})

describe('amounts', () => {
  it.each([
    ['180', '180.00'],
    ['180.', '180.00'],
    ['180.5', '180.50'],
    ['.5', '0.50'],
    [' 0180.05 ', '180.05'],
    ['1.10', '1.10'],
    [0.29, '0.29'],
    [0.01, '0.01'],
    ['90071992547409.91', '90071992547409.91'],
  ])('%s becomes %s', (am, written) => {
    expect(link({ am })).toContain(`&am=${written}&cu=INR`)
  })

  it.each([
    ['.', 'notANumber'],
    ['-', 'notANumber'],
    [' ', 'notANumber'],
    ['1,000', 'notANumber'],
    ['1e3', 'notANumber'],
    ['0x10', 'notANumber'],
    ['१८०', 'notANumber'],
    [Number.NaN, 'notANumber'],
    [Number.POSITIVE_INFINITY, 'notANumber'],
    ['0.00', 'notPositive'],
    ['-5', 'notPositive'],
    [-1e21, 'notPositive'],
    ['1.234', 'tooManyDecimals'],
    [0.1 + 0.2, 'tooManyDecimals'],
    [1e-7, 'tooManyDecimals'],
    [1e21, 'tooLong'],
    ['9'.repeat(400), 'tooLong'],
  ])('%s is refused: %s', (am, reason) => {
    expect(problems({ am })).toEqual([`am ${reason}`])
  })
})

describe('text fields', () => {
  it('reports every problem at once, in link order', () => {
    expect(problems({ pa: 'nobody', pn: '  ', mc: '12a4', tr: 'r'.repeat(36), am: 'x' })).toEqual([
      'pa badAddress',
      'pn missing',
      'mc badCode',
      'tr tooLong',
      'am notANumber',
    ])
  })

  it('holds to the address rule', () => {
    const good = ['a@b', 'ravi.k@examplebank', 'A-1.b@x-y.z', `${'a'.repeat(253)}@b`]
    const bad = ['@b', 'a@', 'a@b@c', 'a_b@c', 'a b@c', 'a@b ', 'मीना@b']
    expect(good.flatMap((pa) => problems({ pa }))).toEqual([])
    expect(bad.map((pa) => problems({ pa }))).toEqual(bad.map(() => ['pa badAddress']))
    expect(problems({ pa: `${'a'.repeat(254)}@b` })).toEqual(['pa tooLong'])
  })

  it('counts characters, not code units, up to each limit', () => {
    // From the notes, "toLink".
    expect(LINK_LIMITS).toEqual({ pa: 255, pn: 99, mc: 4, tr: 35, tn: 50 })
    expect(problems({ pn: '🍵'.repeat(LINK_LIMITS.pn), tn: 'x'.repeat(50), tr: 'x'.repeat(35) })).toEqual([])
    expect(problems({ pn: '🍵'.repeat(LINK_LIMITS.pn + 1) })).toEqual(['pn tooLong'])
  })

  it('refuses half a character instead of throwing', () => {
    expect(problems({ pn: 'tea \ud83c' })).toEqual(['pn badText'])
  })
})
