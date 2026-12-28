import { describe, expect, it } from 'vitest'
import * as blood from '@/lib/blood'
import { BLOOD_GROUPS, type BloodGroup, type Component } from '@/lib/blood'

// Donor row by patient column, both in the order O-, O+, A-, A+, B-, B+, AB-, AB+.
// Red cells: the production table, checked against the eight NHS Blood and Transplant pages.
const RED_CELLS = `
  1 1 1 1 1 1 1 1
  0 1 0 1 0 1 0 1
  0 0 1 1 0 0 1 1
  0 0 0 1 0 0 0 1
  0 0 0 0 1 1 1 1
  0 0 0 0 0 1 0 1
  0 0 0 0 0 0 1 1
  0 0 0 0 0 0 0 1`
// Plasma: the WHO handbook for the letters, the UK handbook for ignoring the sign.
const PLASMA = `
  1 1 0 0 0 0 0 0
  1 1 0 0 0 0 0 0
  1 1 1 1 0 0 0 0
  1 1 1 1 0 0 0 0
  1 1 0 0 1 1 0 0
  1 1 0 0 1 1 0 0
  1 1 1 1 1 1 1 1
  1 1 1 1 1 1 1 1`

const pairs = BLOOD_GROUPS.flatMap((donor) => BLOOD_GROUPS.map((patient) => [donor, patient] as const))
const cells = (table: string) => table.trim().split(/\s+/).map((cell, i) => [...pairs[i]!, cell === '1'] as const)

it('splits every group into the letter and the sign that a reader picks', () => {
  for (const group of BLOOD_GROUPS) expect(blood.splitGroup(group).join('')).toBe(group)
  expect(blood.splitGroup('AB-')).toEqual(['AB', '-'])
  const picked = blood.LETTERS.flatMap((letter) => blood.SIGNS.map((sign) => `${letter}${sign}`))
  expect(picked.sort()).toEqual([...BLOOD_GROUPS].sort())
})

describe('compatible', () => {
  it.each(cells(RED_CELLS))('red cells from %s to %s: %s', (donor, patient, expected) => {
    expect(blood.compatible(donor, patient, 'red-cells')).toBe(expected)
  })

  it.each(cells(PLASMA))('plasma from %s to %s: %s', (donor, patient, expected) => {
    expect(blood.compatible(donor, patient, 'plasma')).toBe(expected)
  })

  it('allows 27 red-cell pairs and 36 plasma pairs', () => {
    const count = (component: Component) => pairs.filter(([d, p]) => blood.compatible(d, p, component)).length
    expect([count('red-cells'), count('plasma')]).toEqual([27, 36])
  })

  it('means red cells when no component is named', () => {
    for (const [d, p] of pairs) expect(blood.compatible(d, p)).toBe(blood.compatible(d, p, 'red-cells'))
  })

  it('turns the letters round for plasma, whatever the signs', () => {
    const positive = (group: BloodGroup) => group.replace('-', '+') as BloodGroup
    for (const [d, p] of pairs)
      expect(blood.compatible(d, p, 'plasma')).toBe(blood.compatible(positive(p), positive(d), 'red-cells'))
  })

  it('gives false for a string that is not a group, as production does', () => {
    for (const component of ['red-cells', 'plasma'] as const)
      for (const bad of ['', 'C+', 'O', 'toString', 'O\u2212']) {
        expect(blood.compatible(bad as BloodGroup, 'AB+', component)).toBe(false)
        expect(blood.compatible('O-', bad as BloodGroup, component)).toBe(false)
      }
  })
})

describe('donorsFor', () => {
  it.each([
    ['O-', 'O-'],
    ['O+', 'O- O+'],
    ['A-', 'O- A-'],
    ['A+', 'O- O+ A- A+'],
    ['B-', 'O- B-'],
    ['B+', 'O- O+ B- B+'],
    ['AB-', 'O- A- B- AB-'],
    ['AB+', 'O- O+ A- A+ B- B+ AB- AB+'],
  ] as const)('red cells for %s come from %s', (patient, donors) => {
    expect(blood.donorsFor(patient)).toEqual(donors.split(' '))
  })

  it('plasma for O comes from everyone, for AB from AB only', () => {
    expect(blood.donorsFor('O-', 'plasma')).toEqual(BLOOD_GROUPS)
    expect(blood.donorsFor('AB+', 'plasma')).toEqual(['AB-', 'AB+'])
  })
})

describe('markers and antibodies', () => {
  it.each([
    ['O-', '', 'A B'],
    ['O+', 'D', 'A B'],
    ['A-', 'A', 'B'],
    ['A+', 'A D', 'B'],
    ['B-', 'B', 'A'],
    ['B+', 'B D', 'A'],
    ['AB-', 'A B', ''],
    ['AB+', 'A B D', ''],
  ] as const)('%s carries [%s] and has antibodies to [%s]', (group, markers, antibodies) => {
    expect(blood.markers(group).join(' ')).toBe(markers)
    expect(blood.antibodies(group).join(' ')).toBe(antibodies)
  })
})

describe('reaction', () => {
  const of = (outcome: blood.Reaction['outcome']) => pairs.filter(([d, p]) => blood.reaction(d, p).outcome === outcome)

  it('is clear for exactly the pairs the ported red-cell table allows', () => {
    for (const [d, p] of pairs) expect(blood.reaction(d, p).outcome === 'clear').toBe(blood.compatible(d, p))
  })

  it('gives 27 clear, 9 sensitising and 28 attacked pairs', () => {
    expect([of('clear').length, of('sensitises').length, of('attacked').length]).toEqual([27, 9, 28])
  })

  it('only sensitises in the nine pairs where D alone is new', () => {
    expect(of('sensitises').map(([d, p]) => `${d} to ${p}`)).toEqual([
      ...['O+ to O-', 'O+ to A-', 'O+ to B-', 'O+ to AB-'],
      ...['A+ to A-', 'A+ to AB-', 'B+ to B-', 'B+ to AB-', 'AB+ to AB-'],
    ])
  })

  it('names what is drawn when A positive cells meet O negative plasma: an attack, and D is new too', () => {
    expect(blood.reaction('A+', 'O-')).toEqual({
      outcome: 'attacked',
      donorMarkers: ['A', 'D'],
      patientMarkers: [],
      patientAntibodies: ['A', 'B'],
      attacked: ['A'],
      dIsNew: true,
    })
  })

  it('finds nothing to attack on O negative cells', () => {
    for (const patient of BLOOD_GROUPS)
      expect(blood.reaction('O-', patient)).toMatchObject({ outcome: 'clear', donorMarkers: [], attacked: [], dIsNew: false })
  })
})

describe('isBloodGroup', () => {
  it('knows the eight groups and nothing else', () => {
    expect(BLOOD_GROUPS.every(blood.isBloodGroup)).toBe(true)
    expect(['A', 'o-', 'length', ''].some(blood.isBloodGroup)).toBe(false)
  })
})
