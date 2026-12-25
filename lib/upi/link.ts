import { SAMPLE_PAYMENT } from './hops'

/**
 * The fields of a payment link that figure 2 lets the reader edit, under the names the link format gives them. An
 * empty, missing or null optional field is left out of the link, so the raw text of an input can be passed in.
 */
export interface LinkFields {
  /** Payee address, `account@provider`. Required. */
  pa: string
  /** Payee name. Required. A real app ignores it and shows the name the bank side sends back. */
  pn: string
  /** Merchant category code, four digits. */
  mc?: string | null
  /** The shop's own reference for the sale. */
  tr?: string | null
  /** A note the payer sees. */
  tn?: string | null
  /** Amount in rupees, as a number or as typed: `180`, `'180.5'`. Without one, the payer types the amount. */
  am?: number | string | null
}

/**
 * Most characters allowed in each field, for `maxLength` on an input. For all but `mc` they are the limits of the
 * payment messages that these values end up in; the link format states none for them.
 */
export const LINK_LIMITS = { pa: 255, pn: 99, mc: 4, tr: 35, tn: 50 } as const

/** Figure 2's default state: the shop's address and name, with no amount. */
export const SAMPLE_LINK: LinkFields = { pa: SAMPLE_PAYMENT.shopAddress, pn: SAMPLE_PAYMENT.shopName }

/**
 * Why a field cannot go in a link.
 * - `missing`: a required field is empty or only spaces.
 * - `tooLong`: over `LINK_LIMITS`; for an amount, more paise than can be counted exactly.
 * - `badAddress`: not `account@provider` in English letters, digits, dots and hyphens.
 * - `badCode`: a category code that is not four digits.
 * - `badText`: half of a two-part character, which no link can hold.
 * - `notANumber`, `notPositive`, `tooManyDecimals`: about the amount. At most two decimals are allowed.
 */
export type LinkReason =
  | 'missing'
  | 'tooLong'
  | 'badAddress'
  | 'badCode'
  | 'badText'
  | 'notANumber'
  | 'notPositive'
  | 'tooManyDecimals'

/** One `key=value` of the link, in the order it appears. */
export interface LinkPart {
  key: 'pa' | 'pn' | 'mc' | 'tr' | 'tn' | 'am' | 'cu'
  /** As a person would write it. */
  value: string
  /** As it stands in the link. */
  encoded: string
}

export type LinkResult =
  | {
      ok: true
      /** The whole link. It has lower-case letters, so the QR encoder must use byte mode. All of it is ASCII. */
      link: string
      /** The same link cut into fields: `upi://pay?` followed by each `key=encoded`, joined with `&`. */
      parts: readonly LinkPart[]
      /** True when the code sets the amount and the payer cannot change it. False when the payer types it. */
      amountFixed: boolean
    }
  | {
      ok: false
      /** Every field that is wrong, one reason each, in link order. */
      problems: readonly { field: keyof LinkFields; reason: LinkReason }[]
    }

/** The address rule: letters, digits, dots and hyphens on both sides of one `@`. */
const ADDRESS = /^[A-Za-z0-9.-]+@[A-Za-z0-9.-]+$/

/** The amount with two decimals, or the reason it cannot be used. Works on the text, so no digit is ever rounded. */
function readAmount(given: number | string): { value: string } | { reason: LinkReason } {
  const text = String(given).trim()
  const match = /^[+-]?(\d*)\.?(\d*)$/.exec(text)
  const size = Number(text)
  if (!match || text === '' || Number.isNaN(size)) {
    // String() writes a very large or very small number with an e, which is a number all the same.
    if (typeof given !== 'number' || !Number.isFinite(given)) return { reason: 'notANumber' }
    return { reason: size <= 0 ? 'notPositive' : size < 1 ? 'tooManyDecimals' : 'tooLong' }
  }
  const [, whole = '', decimals = ''] = match
  if (size <= 0) return { reason: 'notPositive' }
  if (decimals.length > 2) return { reason: 'tooManyDecimals' }
  const rupees = whole.replace(/^0+(?=\d)/, '') || '0'
  if (!Number.isSafeInteger(Number(rupees + decimals.padEnd(2, '0')))) return { reason: 'tooLong' }
  return { value: `${rupees}.${decimals.padEnd(2, '0')}` }
}

/**
 * Builds the link a shop's code carries: `upi://pay?pa=...&pn=...`, in the order pa, pn, mc, tr, tn, am, cu, with
 * `cu=INR` only when there is an amount. Serves figure 2, which passes `link` to the QR encoder. It never throws.
 *
 * It leaves out `sign`, `mode` and `orgid`, although the format lists them as required: a drawing must not invent a
 * signature. A real app may warn about a code without one. Two decimals on the amount are our choice; the format also
 * allows `am=10`.
 */
export function toLink(fields: LinkFields): LinkResult {
  const problems: { field: keyof LinkFields; reason: LinkReason }[] = []
  const parts: LinkPart[] = []

  for (const field of ['pa', 'pn', 'mc', 'tr', 'tn'] as const) {
    const value = fields[field] ?? ''
    const reason = checkText(field, value)
    if (reason) problems.push({ field, reason })
    else if (value) parts.push({ key: field, value, encoded: encode(field, value) })
  }
  const amount = fields.am === undefined || fields.am === null || fields.am === '' ? null : readAmount(fields.am)
  if (amount && 'reason' in amount) problems.push({ field: 'am', reason: amount.reason })
  else if (amount) {
    parts.push({ key: 'am', value: amount.value, encoded: amount.value })
    parts.push({ key: 'cu', value: 'INR', encoded: 'INR' })
  }
  if (problems.length > 0) return { ok: false, problems }
  const query = parts.map(({ key, encoded }) => `${key}=${encoded}`).join('&')
  return { ok: true, link: `upi://pay?${query}`, parts, amountFixed: amount !== null }
}

function checkText(field: 'pa' | 'pn' | 'mc' | 'tr' | 'tn', value: string): LinkReason | null {
  if (value.trim() === '' && (field === 'pa' || field === 'pn')) return 'missing'
  // encodeURIComponent throws on these, and an input can hold one for a moment.
  if (/\p{Surrogate}/u.test(value)) return 'badText'
  if ([...value].length > LINK_LIMITS[field]) return 'tooLong'
  if (field === 'pa' && !ADDRESS.test(value)) return 'badAddress'
  if (field === 'mc' && value !== '' && !/^\d{4}$/.test(value)) return 'badCode'
  return null
}

const encode = (field: string, value: string) => {
  const encoded = encodeURIComponent(value)
  return field === 'pa' ? encoded.replace('%40', '@') : encoded
}
