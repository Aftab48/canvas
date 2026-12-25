import { kit } from '@/strings/en'

// Every number a figure shows or writes into markup goes through this file. Nothing here uses Intl or toLocaleString,
// because the server that writes the page and the browser that hydrates it may format the same number differently.

/** Rounds to two decimals. For every coordinate, size and angle that goes into SVG or HTML. Never gives -0. */
export const fmt = (value: number) => Math.round(value * 100) / 100 + 0

const NBSP = '\u00a0'
const minus = (value: number) => (value < 0 ? '\u2212' : '')

/** 1369 becomes "1,369", and -5 takes a real minus sign. */
export function thousands(value: number) {
  const [whole, decimals] = String(fmt(Math.abs(value))).split('.')
  return minus(value) + whole!.replace(/\B(?=(\d{3})+$)/g, ',') + (decimals ? `.${decimals}` : '')
}

/** percent(145, 1369) is "11%", and percent(0.02, 1, 1) is "2.0%". */
export const percent = (part: number, whole = 1, decimals = 0) => `${((100 * part) / whole).toFixed(decimals)}%`

/** plural(2, 'byte', 'bytes') is "2 bytes". */
export const plural = (count: number, one: string, many: string) => `${thousands(count)} ${count === 1 ? one : many}`

/** The same for the start of a sentence, where a count up to nine is a word: "Two bytes are". */
export const count = (value: number, one = '', many = one) =>
  `${kit.numbers[value] ?? thousands(value)} ${value === 1 ? one : many}`.trim()

/** "A, B and C". */
export const list = (items: readonly string[]) =>
  items.length < 2 ? items.join() : `${items.slice(0, -1).join(', ')} ${kit.and} ${items.at(-1)}`

/** Takes paise. 10643300 becomes "₹1,06,433", grouped the Indian way, with paise only when there are any. */
export function rupees(paise: number, spoken = false) {
  const whole = String(Math.trunc(Math.abs(paise) / 100))
  const rest = Math.round(Math.abs(paise)) % 100
  if (spoken)
    return [
      minus(paise) && kit.minus,
      plural(Number(whole), ...kit.units.rupee),
      rest > 0 && `${kit.and} ${plural(rest, ...kit.units.paisa)}`,
    ]
      .filter(Boolean)
      .join(' ')
  const decimals = rest > 0 ? `.${String(rest).padStart(2, '0')}` : ''
  return `${minus(paise)}₹${whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,')}${decimals}`
}

/** A number and its unit: "4 m", joined by a no-break space, or "4 metres" for anything a screen reader speaks. */
export const measure = (value: string, unit: keyof typeof kit.units, spoken = false) =>
  spoken ? `${value} ${kit.units[unit][value === '1' ? 0 : 1]}` : `${value}${NBSP}${unit}`

/** Metres. "104 m", "1,139 m", "6.6 km", "35 km". With `fine`, also "30 cm" and "4.5 m". */
export function length(metres: number, { spoken = false, fine = false } = {}) {
  const size = Math.abs(metres)
  const as = (value: number, unit: 'cm' | 'm' | 'km') => measure(thousands(value), unit, spoken)
  if (fine && size > 0 && Math.round(size * 100) < 100) return as(Math.round(metres * 100), 'cm')
  if (fine && size < 10) return as(Math.round(metres * 10) / 10, 'm')
  if (Math.round(size) < 2000) return as(Math.round(metres), 'm')
  return as(size < 10_000 ? Math.round(metres / 100) / 10 : Math.round(metres / 1000), 'km')
}

/** Milliseconds. "0.4 s", "40 s", "2 min 20 s", "1 h 35 min". `tenths` keeps the decimal of "4.0 s", for a value being dragged. */
export function duration(ms: number, { spoken = false, tenths = false } = {}) {
  const tenth = Math.round(ms / 100) / 10
  if (tenth < 10) return measure(tenths ? tenth.toFixed(1) : String(tenth), 's', spoken)
  const seconds = Math.round(ms / 1000)
  const minutes = Math.round(seconds / 60)
  const pair = (large: number, unit: 'h' | 'min', small: number, smaller: 'min' | 's') =>
    measure(thousands(large), unit, spoken) + (small > 0 ? ` ${measure(String(small), smaller, spoken)}` : '')
  if (seconds < 60) return measure(String(seconds), 's', spoken)
  if (seconds < 3600) return pair(Math.floor(seconds / 60), 'min', seconds % 60, 's')
  return pair(Math.floor(minutes / 60), 'h', minutes % 60, 'min')
}

/** Minutes after midnight, as a time of day: 540 is "09:00". Rounds down, and wraps at 24 hours. */
export function clock(minutes: number) {
  const minute = ((Math.floor(minutes) % 1440) + 1440) % 1440
  return [Math.floor(minute / 60), minute % 60].map((part) => String(part).padStart(2, '0')).join(':')
}
