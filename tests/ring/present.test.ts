import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

const shown = (state: ring.PhoneState, alert: ring.Alert, modifiers?: ring.Modifiers) => {
  const { result, sound, basis } = ring.present(state, alert, modifiers)
  return [result, sound, basis].join(' ')
}

describe('the table', () => {
  it('names a page, an address and the exact words for every row', () => {
    for (const { id, citations } of ring.OS_RULES) {
      expect(citations.length, id).toBeGreaterThan(0)
      for (const { title, publisher, url, quote } of citations) {
        expect(title && publisher && quote, id).toBeTruthy()
        expect(new URL(url).protocol, id).toBe('https:')
      }
    }
  })

  it('names Android 17 for every row', () => {
    expect(ring.MODEL).toEqual({ android: 17, apiLevel: 37, checkedOn: '2026-12-25' })
    expect(ring.OS_RULES.every(({ android }) => android === 17)).toBe(true)
  })

  it('has every row in the notes, with its result, sound and basis', () => {
    expect(ring.OS_RULES.map(({ id, result, sound, basis }) => [id, result, sound, basis].join(' '))).toEqual([
      'locked/ordinary notification alert documented',
      'locked/call full-screen ringtone documented',
      'in-use/ordinary notification alert documented',
      'in-use/call banner ringtone documented',
      'dnd/ordinary silent none documented',
      'dnd/call silent none platform-source',
      'dnd-allowed/call as-screen  documented',
      'saver/ordinary may-be-delayed alert documented',
      'saver-exempt/call as-screen  inferred',
      'saver/call unknown unknown unknown',
      'dozing/ordinary delayed none documented',
      'dozing/call full-screen ringtone documented',
      'fsi-denied banner  documented',
      'ringer-vibrate as-screen vibrate inferred',
      'ringer-silent as-screen none inferred',
      'downgraded no-call none documented',
      'downgraded-exempt as-screen  inferred',
      'downgraded-dozing no-call none documented',
      'downgraded-dozing-exempt unknown unknown unknown',
      'app-restricted no-call none documented',
      'stopped no-call none documented',
      'dnd-total silent none platform-source',
    ])
  })
})

describe('phone state by alert', () => {
  it.each([
    ['locked', 'ordinary', {}, 'notification alert documented'],
    ['locked', 'call', {}, 'full-screen ringtone documented'],
    ['in-use', 'ordinary', {}, 'notification alert documented'],
    ['in-use', 'call', {}, 'banner ringtone documented'],
    ['dnd', 'ordinary', {}, 'silent none documented'],
    ['dnd', 'call', {}, 'silent none platform-source'],
    ['dnd', 'call', { dndAllowsApp: true }, 'full-screen ringtone documented'],
    ['dnd', 'call', { dndAllowsApp: true, screen: 'in-use' }, 'banner ringtone documented'],
    ['saver', 'ordinary', {}, 'may-be-delayed alert documented'],
    ['saver', 'call', {}, 'full-screen ringtone inferred'],
    ['saver', 'call', { screen: 'in-use' }, 'banner ringtone inferred'],
    ['saver', 'call', { batteryExempt: false }, 'unknown unknown unknown'],
    ['dozing', 'ordinary', {}, 'delayed none documented'],
    ['dozing', 'call', {}, 'full-screen ringtone documented'],
  ] as const)('%s, %s, %o', (state, alert, modifiers, expected) => expect(shown(state, alert, modifiers)).toBe(expected))

  it('says that an unknown under Battery Saver depends on the phone maker', () => {
    const unknown = ring.present('saver', 'call', { batteryExempt: false })
    expect(unknown).toMatchObject({ variesByMaker: true, delivery: 'unknown', decidedBy: 'saver/call', fault: null })
    expect(ring.present('locked', 'call').variesByMaker).toBe(false)
  })

  it('says when an alert reaches the phone', () => {
    const delivery = (state: ring.PhoneState, modifiers?: ring.Modifiers) => ring.present(state, 'ordinary', modifiers).delivery
    expect(['locked', 'dnd', 'saver', 'dozing'].map((state) => delivery(state as ring.PhoneState))).toEqual([
      'now',
      'now',
      'maybe-later',
      'later',
    ])
  })
})

describe('conditions on top of a call', () => {
  it.each([
    ['locked', { fsiDenied: true }, 'banner ringtone documented'],
    ['dozing', { fsiDenied: true }, 'banner ringtone documented'],
    ['in-use', { fsiDenied: true }, 'banner ringtone documented'],
    ['locked', { ringer: 'vibrate' }, 'full-screen vibrate inferred'],
    ['in-use', { ringer: 'silent' }, 'banner none inferred'],
    ['locked', { downgraded: true, batteryExempt: false }, 'no-call none documented'],
    ['locked', { downgraded: true }, 'full-screen ringtone inferred'],
    ['dozing', { downgraded: true, batteryExempt: false }, 'no-call none documented'],
    ['dozing', { downgraded: true }, 'unknown unknown unknown'],
    ['locked', { appRestricted: true }, 'no-call none documented'],
    ['locked', { stopped: true }, 'no-call none documented'],
    ['dnd', { dndTotal: true, dndAllowsApp: true }, 'silent none platform-source'],
  ] as const)('%s, %o', (state, modifiers, expected) => expect(shown(state, 'call', modifiers)).toBe(expected))

  it('gives a banner 60 seconds only without the full-screen permission', () => {
    expect(ring.present('locked', 'call', { fsiDenied: true }).bannerMs).toBe(60_000)
    expect(ring.present('in-use', 'call', { fsiDenied: true }).bannerMs).toBe(60_000)
    expect(ring.present('in-use', 'call').bannerMs).toBe(null)
    expect(ring.present('dnd', 'call', { fsiDenied: true }).bannerMs).toBe(null)
  })

  it('applies them in order: arrival, Do Not Disturb, screen, permission, ringer', () => {
    const ids = (state: ring.PhoneState, modifiers: ring.Modifiers) =>
      ring.present(state, 'call', modifiers).rules.map(({ id }) => id)
    expect(ids('dnd', { downgraded: true, dndAllowsApp: true, screen: 'in-use', fsiDenied: true, ringer: 'vibrate' })).toEqual([
      'downgraded-exempt',
      'dnd-allowed/call',
      'in-use/call',
      'fsi-denied',
      'ringer-vibrate',
    ])
    // What stops it early leaves the rest unasked.
    expect(ids('dnd', { stopped: true, appRestricted: true, downgraded: true })).toEqual(['stopped'])
    expect(ids('dnd', { fsiDenied: true, ringer: 'silent' })).toEqual(['dnd/call'])
    expect(ids('saver', { downgraded: true, batteryExempt: false })).toEqual(['downgraded'])
  })

  it('tells a push that never came from one whose service was refused', () => {
    const delivery = (state: ring.PhoneState, modifiers?: ring.Modifiers) => ring.present(state, 'call', modifiers).delivery
    // These two arrive, and only then does Android refuse the service. The relay agrees: it drops them at 'start'.
    for (const modifiers of [{ appRestricted: true }, { downgraded: true, batteryExempt: false }]) {
      expect(delivery('locked', modifiers)).toBe('now')
      const relay = ring.run({ phone: ring.present('locked', 'call', modifiers) })
      expect(relay.ok && relay.attempts[0]!.handovers.map(({ status }) => status).slice(0, 3)).toEqual(['done', 'done', 'dropped'])
    }
    expect(delivery('locked', { stopped: true })).toBe('never')
    expect(delivery('dozing', { downgraded: true, batteryExempt: false })).toBe('never')
    expect(delivery('dnd')).toBe('now')
  })

  it('names what stopped a call in the terms of the relay', () => {
    const fault = (state: ring.PhoneState, modifiers?: ring.Modifiers) => ring.present(state, 'call', modifiers).fault
    expect(fault('locked')).toBe(null)
    expect(fault('locked', { ringer: 'silent' })).toBe(null)
    expect(fault('dnd')).toBe('not-noticed')
    expect(fault('locked', { stopped: true })).toBe('app-stopped')
    expect(fault('locked', { appRestricted: true })).toBe('start-refused')
    expect(fault('locked', { downgraded: true, batteryExempt: false })).toBe('start-refused')
    expect(fault('dozing', { downgraded: true, batteryExempt: false })).toBe('push-expired')
  })
})

describe('an ordinary alert', () => {
  it('follows the ringer', () => {
    expect(shown('locked', 'ordinary', { ringer: 'vibrate' })).toBe('notification vibrate inferred')
    expect(shown('in-use', 'ordinary', { ringer: 'silent' })).toBe('notification none inferred')
    expect(shown('dnd', 'ordinary', { dndTotal: true })).toBe('silent none platform-source')
    // Nothing sounds yet, so the ringer has no say.
    expect(shown('dnd', 'ordinary', { ringer: 'vibrate' })).toBe('silent none documented')
    expect(shown('dozing', 'ordinary', { ringer: 'vibrate' })).toBe('delayed none documented')
  })

  it('stays unknown where the model has no row', () => {
    for (const modifiers of [{ stopped: true }, { appRestricted: true }, { dndAllowsApp: true }])
      expect(ring.present('dnd', 'ordinary', modifiers)).toMatchObject({ result: 'unknown', decidedBy: null, rules: [], basis: 'unknown' })
  })
})

it('has an answer with sources for every state, alert and single condition', () => {
  const conditions: ring.Modifiers[] = [
    {},
    { screen: 'in-use' },
    { batteryExempt: false },
    { fsiDenied: true },
    { ringer: 'silent' },
    { downgraded: true },
    { downgraded: true, batteryExempt: false },
    { dndTotal: true },
  ]
  for (const state of ['locked', 'in-use', 'dnd', 'saver', 'dozing'] as const)
    for (const alert of ['call', 'ordinary'] as const)
      for (const modifiers of conditions) {
        const { rules, result } = ring.present(state, alert, modifiers)
        expect(rules.length, `${state} ${alert}`).toBeGreaterThan(0)
        expect(result).not.toBe('as-screen')
      }
})
