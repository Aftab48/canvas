import { expect, it } from 'vitest'
import { site } from '@/strings/en'

it('writes dates and reading times the way the site shows them', () => {
  expect(site.updated('2026-12-25')).toBe('Updated 25 Dec 2026')
  expect(site.updated('2027-01-01')).toBe('Updated 1 Jan 2027')
  expect(site.readingTime(9)).toBe('9 min')
})
