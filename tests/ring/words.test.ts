import { expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const land = (state: ring.PhoneState, modifiers?: ring.Modifiers, alert: ring.Alert = 'call') => ring.landed(ring.present(state, alert, modifiers))

it('lands a call in one of three ways', () => {
  expect((['locked', 'in-use', 'dnd'] as const).map((state) => land(state)?.landing)).toEqual([...ring.LANDINGS])
  expect(land('dozing')).toEqual({ landing: 'full-screen', rings: true, basis: 'documented', verdict: 'full-screen' })
})

it('has no way to land a call that never shows, one that no page settles, or an ordinary alert', () => {
  expect(land('locked', { stopped: true })).toBeNull()
  expect(land('saver', { batteryExempt: false })).toBeNull()
  expect(land('dozing', { downgraded: true })).toBeNull()
  expect(land('locked', {}, 'ordinary')).toBeNull()
})

it('says “should” only of the whole screen, because those are the words of that verdict', () => {
  expect(land('locked', { downgraded: true })).toMatchObject({ verdict: 'inferred', basis: 'inferred' })
  expect(land('in-use', { downgraded: true })).toMatchObject({ verdict: 'banner', basis: 'inferred' })
  expect(land('dnd', { downgraded: true })).toMatchObject({ verdict: 'silent', rings: false })
})

it('breaks each handover with a fault that sits on it', () => {
  for (const { id } of ring.HANDOVERS) expect(ring.FAULTS[ring.CUTS[id]].at).toBe(id)
})
