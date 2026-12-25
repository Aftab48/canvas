import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as ring from '@/lib/ring'

describe('the library as a whole', () => {
  it('exports the functions the figures are built on', () => {
    for (const name of ['present', 'run', 'decide', 'deliver', 'budget'] as const) expect(ring[name]).toBeTypeOf('function')
  })

  it('gives the same answer every time and leaves its input alone', () => {
    const freeze = <T extends object>(value: T): T => {
      for (const part of Object.values(value)) if (part && typeof part === 'object') freeze(part)
      return Object.freeze(value)
    }
    const input = freeze(ring.fromControls({ list: 'always', minute: 180, ageMinutes: 5, callsToday: 2, threadRang: false, nightCalls: true }))
    const all = () => {
      const decision = freeze(ring.decide(...input))
      const phone = freeze(ring.present('saver', 'call', freeze({ ringer: 'vibrate' as const })))
      return {
        decision,
        phone,
        run: ring.run(freeze({ decision, phone, first: { response: 'ignore' as const } })),
        delivery: ring.deliver(freeze({ ...ring.PUSHES.ordinary, sentMs: 1 }), freeze({ dozesFromMs: 0 }), freeze({ untilMs: 1e8 })),
        budget: ring.budget(freeze({ ...ring.EXAMPLE_STEPS }), 'connect-first'),
      }
    }
    expect(all()).toEqual(all())
  })

  it('reads no clock, no chance and no page, and imports nothing from outside', () => {
    const folder = new URL('../../lib/ring/', import.meta.url)
    for (const file of readdirSync(folder)) {
      const code = readFileSync(new URL(file, folder), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '')
      expect(code, file).not.toMatch(/Math\.random|Date\.now|new Date|performance\.|\bdocument\.|\bwindow\.[a-z]+\(|process\./)
      for (const [, from] of code.matchAll(/from '([^']+)'/g)) expect(from, file).toMatch(/^\.\//)
    }
  })
})
